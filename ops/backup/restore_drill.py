#!/usr/bin/env python3
"""Isolated restore drill for an Oriens backup point (database + uploads).

Downloads both manifests and archives (or reads --local files), checks size and SHA-256, decrypts
with the offline age identity and restores into a disposable PostgreSQL 17 container with no network.
Accepts no database URL: it can never touch production. Removes plaintext and the container at the end.
"""
import argparse
import hashlib
import json
import os
import secrets
import shutil
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import oriens_backup as backup

ARCHIVES = {"database": "oriens.dump.age", "uploads": "uploads.tar.age"}


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as source:
        for chunk in iter(lambda: source.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fetch(args, config, work):
    """Return {kind: (manifest, encrypted archive path)} after integrity checks."""
    points = {}
    if args.local:
        sources = {kind: (Path(args.local) / f"{kind}.manifest.json", Path(args.local) / ARCHIVES[kind])
                   for kind in ARCHIVES}
    else:
        state = json.loads(Path(args.state).read_text())
        bucket = backup.Bucket(config, args.credentials)
        sources = {}
        for kind in ARCHIVES:
            manifest_path = work / f"{kind}.manifest.json"
            bucket.get(state[kind]["manifest"], manifest_path)
            manifest = json.loads(manifest_path.read_text())
            archive = work / ARCHIVES[kind]
            bucket.get(manifest["object"], archive)
            sources[kind] = (manifest_path, archive)
    for kind, (manifest_path, archive) in sources.items():
        manifest = json.loads(Path(manifest_path).read_text())
        if manifest["kind"] != kind or Path(manifest["object"]).name != ARCHIVES[kind]:
            raise backup.BackupError(f"manifesto de {kind} não corresponde ao arquivo")
        if archive.stat().st_size != manifest["bytes"] or sha256(archive) != manifest["sha256"]:
            raise backup.BackupError(f"{kind}: tamanho ou SHA-256 difere do manifesto")
        points[kind] = (manifest, archive)
    return points


def take_identity(identity, work):
    """Move the operator-dropped key into the private work dir: no symlink, regular 0600 file only.

    The original name is unlinked (never followed), so the key leaves /run as soon as the drill starts.
    """
    try:
        fd = os.open(identity, os.O_RDONLY | os.O_NOFOLLOW)
    except OSError:
        raise backup.BackupError("a chave age precisa ser um arquivo comum com modo 0600, sem link") from None
    with os.fdopen(fd, "rb") as source:
        info = os.fstat(source.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_mode & 0o077:
            raise backup.BackupError("a chave age precisa ser um arquivo comum com modo 0600, sem link")
        key = source.read()
    os.unlink(identity)
    private = work / "identity"
    private.write_bytes(key)
    return private


def decrypt(identity, source, target):
    backup.run(["age", "--decrypt", "--identity", str(identity), "--output", str(target), str(source)])


def psql(container, sql):
    out = backup.run(["docker", "exec", container, "psql", "-X", "-At", "-v", "ON_ERROR_STOP=1",
                      "-U", "postgres", "-d", "drill", "-c", sql])
    return out.stdout.decode().strip()


def restore_database(image, dump, manifest):
    container = f"oriens-drill-{secrets.token_hex(4)}"
    # No network, no published port, no host mounts besides the read-only dump; RAM-only data directory.
    backup.run(["docker", "run", "--detach", "--rm", "--pull=never", "--network=none", f"--name={container}",
                "--memory=1g", "--pids-limit=256", "--log-driver=none",
                "--tmpfs=/var/lib/postgresql/data:size=2g", f"--volume={dump}:/drill/oriens.dump:ro",
                f"--env=POSTGRES_PASSWORD={secrets.token_urlsafe(24)}", "--env=POSTGRES_DB=drill", image])
    try:
        for _ in range(120):
            # TCP probe: during initdb the entrypoint's temporary server listens only on the socket.
            ready = subprocess.run(["docker", "exec", container, "pg_isready", "-h", "127.0.0.1",
                                    "-U", "postgres", "-d", "drill"],
                                   capture_output=True)
            if ready.returncode == 0:
                break
            time.sleep(0.5)
        else:
            raise backup.BackupError("PostgreSQL descartável não ficou pronto")
        # The dump (--schema=public) recreates the schema; the brand-new database already has an empty one.
        psql(container, "DROP SCHEMA public")
        backup.run(["docker", "exec", container, "pg_restore", "-U", "postgres", "-d", "drill",
                    "--single-transaction", "--exit-on-error", "--no-owner", "--no-acl", "/drill/oriens.dump"])
        source = manifest["source"]
        tables = int(psql(container, "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"))
        flyway = psql(container, "SELECT version FROM flyway_schema_history WHERE success "
                                 "ORDER BY installed_rank DESC LIMIT 1")
        if tables != source["public_tables"] or flyway != source["flyway_version"]:
            raise backup.BackupError(f"restaurado: {tables} tabelas e Flyway {flyway}; manifesto: "
                                     f"{source['public_tables']} e {source['flyway_version']}")
        attachments = psql(container, "SELECT id || ' ' || bytes FROM task_attachments "
                                      "WHERE unused_since IS NULL ORDER BY id")
        users = int(psql(container, "SELECT count(*) FROM users"))
        return {"public_tables": tables, "flyway_version": flyway, "users": users,
                "attachments": [line.split() for line in attachments.splitlines() if line]}
    finally:
        subprocess.run(["docker", "rm", "--force", container], capture_output=True)


def restore_uploads(archive, target, attachments):
    target.mkdir(mode=0o700)
    backup.run(["tar", "--extract", "--no-same-owner", "--no-same-permissions", f"--file={archive}",
                f"--directory={target}"])
    files = [path for path in target.rglob("*") if path.is_file()]
    missing = [ident for ident, size in attachments
               if not (path := target / "oriens-uploads" / "task-attachments" / ident).is_file()
               or path.stat().st_size != int(size)]
    if missing:
        raise backup.BackupError(f"{len(missing)} anexo(s) do banco ausentes ou com tamanho diferente")
    return {"files": len(files), "attachments_checked": len(attachments)}


def drill(args):
    config = backup.load_config(args.config)
    started = time.monotonic()
    timings = {}
    work = Path(tempfile.mkdtemp(prefix="oriens-drill-", dir=args.work_parent))
    try:
        identity = take_identity(args.identity, work)
        points = fetch(args, config, work)
        timings["fetch_verify_s"] = round(time.monotonic() - started, 1)
        step = time.monotonic()
        dump, tar = work / "oriens.dump", work / "uploads.tar"
        decrypt(identity, points["database"][1], dump)
        decrypt(identity, points["uploads"][1], tar)
        timings["decrypt_s"] = round(time.monotonic() - step, 1)
        step = time.monotonic()
        database = restore_database(config["postgres_image"], dump, points["database"][0])
        timings["database_restore_s"] = round(time.monotonic() - step, 1)
        step = time.monotonic()
        uploads = restore_uploads(tar, work / "uploads", database.pop("attachments"))
        timings["uploads_restore_s"] = round(time.monotonic() - step, 1)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    timings["total_s"] = round(time.monotonic() - started, 1)
    report = {"database_point": points["database"][0]["created_at"],
              "uploads_point": points["uploads"][0]["created_at"],
              "database": database, "uploads": uploads, "timings": timings}
    print(json.dumps(report, indent=2))
    if args.metrics_dir:
        backup.write_metrics(args.metrics_dir, "oriens_backup_restore.prom", [
            "# Oriens restore drill: last successful isolated restore of database and uploads.",
            f"oriens_backup_restore_timestamp_seconds {time.time():.0f}",
            f"oriens_backup_restore_duration_seconds {timings['total_s']}"])
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--identity", required=True, help="age identity file (0600); taken and deleted")
    parser.add_argument("--config", default="/etc/oriens-backup/config.json")
    parser.add_argument("--credentials", default="/etc/oriens-backup/r2.credentials")
    parser.add_argument("--state", default="/var/lib/oriens-backup/last.json")
    parser.add_argument("--local", help="directory with *.manifest.json and archives already downloaded")
    parser.add_argument("--work-parent", default="/var/tmp")
    parser.add_argument("--metrics-dir")
    args = parser.parse_args(argv)
    os.umask(0o077)
    try:
        return drill(args)
    except (backup.BackupError, OSError, ValueError, KeyError) as exc:
        print(f"ensaio falhou: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
