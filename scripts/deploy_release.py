"""Validate the production dispatch and the attested release artifacts."""

import argparse
import hashlib
import hmac
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile


REPOSITORY = "Guga2111/Oriens"
IMAGE_REPOSITORY = "ghcr.io/guga2111/oriens-api"
ALLOWED_ACTORS = {"Guga2111"}
TAG = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")
SHA256 = re.compile(r"[0-9a-f]{64}")
GIT_SHA = re.compile(r"[0-9a-f]{40}")
SIGNER = f"{REPOSITORY}/.github/workflows/release-artifacts.yml"


def validate_dispatch(tag, environment):
    if (
        environment.get("GITHUB_REPOSITORY") != REPOSITORY
        or environment.get("GITHUB_EVENT_NAME") != "workflow_dispatch"
        or environment.get("GITHUB_REF") != "refs/heads/main"
    ):
        raise ValueError("Use o workflow_dispatch da main de Guga2111/Oriens.")
    if any(environment.get(name) not in ALLOWED_ACTORS for name in (
        "GITHUB_ACTOR", "GITHUB_TRIGGERING_ACTOR",
    )):
        raise ValueError("O ator original e o ator da execução precisam estar na lista de deploy.")
    if not TAG.fullmatch(tag):
        raise ValueError("Informe uma tag no formato vX.Y.Z.")


def verify_attestation(manifest_path, revision):
    if not GIT_SHA.fullmatch(revision):
        raise ValueError("O SHA da tag precisa ser o SHA completo do commit.")
    verification = subprocess.run(
        ["gh", "attestation", "verify", str(manifest_path), "--repo", REPOSITORY,
         "--signer-workflow", SIGNER, "--source-ref", "refs/heads/main",
         "--source-digest", revision, "--signer-digest", revision, "--deny-self-hosted-runners"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90, check=False,
    )
    if verification.returncode != 0:
        raise ValueError("Não foi possível validar a atestação do workflow de release para este SHA.")


def validate_release(tag, revision, release, verified_manifest):
    if (
        not TAG.fullmatch(tag)
        or release["tag_name"] != tag
        or release["draft"] is not False
        or release["prerelease"] is not False
    ):
        raise ValueError("A tag precisa ter uma release publicada e estável.")

    manifest = json.loads(verified_manifest)
    if manifest["tag"] != tag or manifest["revision"] != revision or not GIT_SHA.fullmatch(revision):
        raise ValueError("A tag ou o SHA do manifesto diverge da release.")
    image, spa_sha = manifest["image"], manifest["spa_sha256"]
    if not re.fullmatch(rf"{re.escape(IMAGE_REPOSITORY)}@sha256:[0-9a-f]{{64}}", image) or not SHA256.fullmatch(spa_sha):
        raise ValueError("O manifesto contém digest de imagem ou SHA-256 da SPA inválido.")

    archive = f"oriens-spa-{tag}.tar.gz"
    checksum = f"{spa_sha}  {archive}\n".encode()
    assets = release["assets"]
    for name, digest in (
        (archive, spa_sha),
        (archive + ".sha256", hashlib.sha256(checksum).hexdigest()),
        (f"oriens-release-proof-{tag}.json", hashlib.sha256(verified_manifest).hexdigest()),
    ):
        matches = [asset for asset in assets if asset["name"] == name]
        if len(matches) != 1 or matches[0]["digest"] != "sha256:" + digest:
            raise ValueError("Os anexos da Release divergem do manifesto atestado.")
    return image, spa_sha


def verify_spa(archive, expected):
    if not SHA256.fullmatch(expected):
        raise ValueError("SHA-256 da SPA inválido.")
    checksum = archive.with_name(archive.name + ".sha256")
    if checksum.read_bytes() != f"{expected}  {archive.name}\n".encode():
        raise ValueError("O anexo SHA-256 da SPA diverge da release.")
    with archive.open("rb") as stream:
        if not hmac.compare_digest(hashlib.file_digest(stream, "sha256").hexdigest(), expected):
            raise ValueError("O conteúdo da SPA diverge do SHA-256 da release.")

    # The remote extractor receives only directories and regular files.
    entries = set()
    with tarfile.open(archive, mode="r:gz") as contents:
        for item in contents:
            path = PurePosixPath(item.name)
            if (
                path.is_absolute() or ".." in path.parts or path in entries
                or not (item.isdir() or item.isfile())
                or (not path.parts and not item.isdir())
            ):
                raise ValueError("A SPA contém uma entrada inválida ou duplicada.")
            if path == PurePosixPath("index.html") and (not item.isfile() or item.size == 0):
                raise ValueError("A SPA precisa de um index.html regular e não vazio.")
            entries.add(path)
    if PurePosixPath("index.html") not in entries:
        raise ValueError("A SPA precisa de um index.html.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("dispatch").add_argument("tag")
    resolve = commands.add_parser("resolve")
    resolve.add_argument("tag")
    resolve.add_argument("revision")
    resolve.add_argument("release", type=Path)
    resolve.add_argument("manifest", type=Path)
    verify = commands.add_parser("verify-spa")
    verify.add_argument("archive", type=Path)
    verify.add_argument("sha256")
    args = parser.parse_args()

    try:
        if args.command == "dispatch":
            validate_dispatch(args.tag, os.environ)
        elif args.command == "resolve":
            verify_attestation(args.manifest, args.revision)
            image, spa = validate_release(
                args.tag, args.revision, json.loads(args.release.read_text()), args.manifest.read_bytes(),
            )
            print(f"image={image}\nspa_sha256={spa}")
        else:
            verify_spa(args.archive, args.sha256)
    except (KeyError, ValueError, OSError, TypeError, AttributeError, tarfile.TarError, subprocess.TimeoutExpired) as error:
        # For malformed external metadata, keep the error free of its contents.
        if type(error) is ValueError:
            parser.exit(1, f"{error}\n")
        parser.exit(1, "Não foi possível validar os artefatos da release.\n")


if __name__ == "__main__":
    main()
