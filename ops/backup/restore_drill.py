#!/usr/bin/env python3
"""Isolated restore drill for an Oriens backup point (database + uploads).

Reads the latest local points (from the state file), checks size and SHA-256, decrypts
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
import tarfile
import tempfile
import time
from pathlib import Path

import oriens_backup as backup

ARCHIVES = backup.ARCHIVES


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as source:
        for chunk in iter(lambda: source.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def locate(args):
    """Return {kind: (manifest, archive path)} for the latest local points, after integrity checks.

    The point comes from the root-only state file, and its SHA-256 must match both that record and
    the manifest stored next to the archive.
    """
    root = Path(args.backup_dir).resolve()
    state = json.loads(Path(args.state).read_text())
    found = {}
    for kind, name in ARCHIVES.items():
        entry = root / state[kind]["path"]
        if entry.is_symlink() or entry.resolve().parent != root / kind:
            raise backup.BackupError(f"{kind}: ponto fora de {root}")
        manifest = json.loads((entry / "manifest.json").read_text())
        archive = entry / name
        if manifest["kind"] != kind or manifest["archive"] != name or archive.is_symlink():
            raise backup.BackupError(f"manifesto de {kind} não corresponde ao arquivo")
        if manifest["sha256"] != state[kind]["sha256"]:
            raise backup.BackupError(f"{kind}: SHA-256 do manifesto difere do registro local")
        if archive.stat().st_size != manifest["bytes"] or sha256(archive) != manifest["sha256"]:
            raise backup.BackupError(f"{kind}: tamanho ou SHA-256 difere do manifesto")
        found[kind] = (manifest, archive)
    return found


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
        key = source.read(1025)
    os.unlink(identity)
    lines = [line for line in key.decode(errors="replace").splitlines() if line and not line.startswith("#")]
    if len(key) > 1024 or not lines or not all(line.startswith("AGE-SECRET-KEY-1") for line in lines):
        # Plugin identities (AGE-PLUGIN-…) would make root run age-plugin-* from PATH.
        raise backup.BackupError("a chave precisa ter só linhas AGE-SECRET-KEY-1 (até 1 KiB)")
    private = work / "identity"
    private.write_bytes(key)
    return private


def decrypt_into(identity, archive, consumer):
    """Stream age's plaintext straight into consumer's stdin: no decrypted dump on disk, no bind mount."""
    with subprocess.Popen(["age", "--decrypt", "--identity", str(identity), str(archive)],
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE) as plain:
        try:
            result = subprocess.run(consumer, stdin=plain.stdout, capture_output=True, timeout=backup.STEP_TIMEOUT)
            plain.stdout.close()
            code = plain.wait(timeout=60)
        except subprocess.TimeoutExpired:
            plain.kill()
            raise backup.BackupError("decifrar ou restaurar excedeu o tempo limite") from None
    if code:
        raise backup.BackupError(f"age terminou com código {code}")
    if result.returncode:
        detail = result.stderr.decode(errors="replace").strip()[-300:]
        raise backup.BackupError(f"{Path(consumer[0]).name} terminou com código {result.returncode}: {detail}")


def psql(container, sql):
    out = backup.run(["docker", "exec", container, "psql", "-X", "-At", "-v", "ON_ERROR_STOP=1",
                      "-U", "postgres", "-d", "drill", "-c", sql])
    return out.stdout.decode().strip()


def restore_database(image, identity, archive, manifest):
    container = f"oriens-drill-{secrets.token_hex(4)}"
    # No network, no published port, no host mounts; RAM-only data directory. The dump arrives on stdin.
    backup.run(["docker", "run", "--detach", "--rm", "--pull=never", "--network=none", f"--name={container}",
                "--memory=1g", "--pids-limit=256", "--log-driver=none",
                "--tmpfs=/var/lib/postgresql/data:size=2g",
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
        decrypt_into(identity, archive, ["docker", "exec", "-i", container, "pg_restore", "-U", "postgres",
                                         "-d", "drill", "--single-transaction", "--exit-on-error",
                                         "--no-owner", "--no-acl"])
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


def restore_uploads(identity, archive, target, attachments):
    """Extract with tarfile's "data" filter: no links out of target, absolute paths, devices or owners."""
    target.mkdir(mode=0o700)
    with subprocess.Popen(["age", "--decrypt", "--identity", str(identity), str(archive)],
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE) as plain:
        try:
            with tarfile.open(fileobj=plain.stdout, mode="r|") as members:
                members.extractall(target, filter="data")
        except (tarfile.TarError, OSError) as exc:
            plain.kill()
            raise backup.BackupError(f"tar dos uploads recusado: {type(exc).__name__}") from None
        finally:
            plain.stdout.close()
        if plain.wait(timeout=60):
            raise backup.BackupError("age terminou com erro ao decifrar os uploads")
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
        # Archives are read in place (encrypted); only the key and the plain uploads go to /run.
        points = locate(args)
        timings["verify_s"] = round(time.monotonic() - started, 1)
        step = time.monotonic()
        database = restore_database(config["postgres_image"], identity, points["database"][1],
                                    points["database"][0])
        timings["database_restore_s"] = round(time.monotonic() - step, 1)
        step = time.monotonic()
        uploads = restore_uploads(identity, points["uploads"][1], work / "uploads", database.pop("attachments"))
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
    parser.add_argument("--state", default="/var/lib/oriens-backup/last.json")
    parser.add_argument("--backup-dir", default="/var/backups/oriens")
    # The unit passes its RuntimeDirectory (tmpfs, 0700): the key and extracted uploads stay in memory.
    parser.add_argument("--work-parent", default="/run/oriens-backup-drill")
    parser.add_argument("--metrics-dir")
    args = parser.parse_args(argv)
    os.umask(0o077)
    try:
        return drill(args)
    except (backup.BackupError, OSError, ValueError, KeyError) as exc:
        print(f"ensaio falhou: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001 - report the type only; never dump data or arguments
        print(f"ensaio falhou: erro inesperado {type(exc).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
