"""Validate the production dispatch and the artifacts recorded by Release."""

import argparse
import hashlib
import hmac
import json
import os
from pathlib import Path, PurePosixPath
import re
import tarfile


REPOSITORY = "Guga2111/Oriens"
IMAGE_REPOSITORY = "ghcr.io/guga2111/oriens-api"
ALLOWED_ACTORS = {"Guga2111"}
TAG = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")
SHA256 = re.compile(r"[0-9a-f]{64}")
MARKER = "<!-- oriens-release-artifacts -->"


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


def validate_release(tag, release):
    if (
        not TAG.fullmatch(tag)
        or release["tag_name"] != tag
        or release["draft"] is not False
        or release["prerelease"] is not False
    ):
        raise ValueError("A tag precisa ter uma release publicada e estável.")

    body = release["body"].replace("\r\n", "\n")
    if body.count(MARKER) != 1:
        raise ValueError("A release precisa ter um único registro de artefatos verificados.")

    archive = f"oriens-spa-{tag}.tar.gz"
    records = body.split(MARKER, 1)[1].strip().splitlines()
    if len(records) != 2:
        raise ValueError("O registro precisa informar a imagem da API e o SHA-256 da SPA.")
    image = re.fullmatch(
        rf"- API \(OCI\): ({re.escape(IMAGE_REPOSITORY)}@sha256:[0-9a-f]{{64}})", records[0]
    )
    spa = re.fullmatch(rf"- SPA: {re.escape(archive)} \(SHA-256: ([0-9a-f]{{64}})\)", records[1])
    if not image or not spa:
        raise ValueError("A referência da API ou o SHA-256 da SPA é inválido.")

    checksum = f"{spa[1]}  {archive}\n"
    assets = release["assets"]
    for name, digest in (
        (archive, spa[1]),
        (archive + ".sha256", hashlib.sha256(checksum.encode()).hexdigest()),
    ):
        matches = [asset for asset in assets if asset["name"] == name]
        if len(matches) != 1 or matches[0]["digest"] != "sha256:" + digest:
            raise ValueError("Os dois anexos precisam ter hashes registrados e consistentes.")
    return image[1], spa[1]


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
    resolve.add_argument("release", type=Path)
    verify = commands.add_parser("verify-spa")
    verify.add_argument("archive", type=Path)
    verify.add_argument("sha256")
    args = parser.parse_args()

    try:
        if args.command == "dispatch":
            validate_dispatch(args.tag, os.environ)
        elif args.command == "resolve":
            image, spa = validate_release(args.tag, json.loads(args.release.read_text()))
            print(f"image={image}\nspa_sha256={spa}")
        else:
            verify_spa(args.archive, args.sha256)
    except (KeyError, ValueError, OSError, TypeError, AttributeError, tarfile.TarError) as error:
        # For malformed external metadata, keep the error free of its contents.
        if type(error) is ValueError:
            parser.exit(1, f"{error}\n")
        parser.exit(1, "Não foi possível validar os artefatos da release.\n")


if __name__ == "__main__":
    main()
