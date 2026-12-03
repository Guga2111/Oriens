#!/usr/bin/env python3
"""Daily encrypted Oriens backup (database + uploads) to a root-only directory on the VPS.

Standard library only. External tools: docker (pinned postgres:17 image), age and tar. Only the
age public keys live on the VPS; credentials stay in root-only files and are never printed.
The only copy outside the VPS is the weekly Hostinger snapshot (risk accepted by the CEO).
"""
import argparse
import configparser
import datetime as dt
import fcntl
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path

KINDS = ("database", "uploads")
CONFIG_KEYS = {"age_recipients", "postgres_image", "retention_days", "max_object_bytes",
               "max_total_bytes", "min_free_bytes"}
ARCHIVES = {"database": "oriens.dump.age", "uploads": "uploads.tar.age"}
ENTRY = re.compile(r"(\d{8}T\d{6}Z)-[0-9a-f]{8}")
META_SQL = ("SELECT current_setting('server_version_num'),"
            " (SELECT version FROM public.flyway_schema_history WHERE success"
            "  ORDER BY installed_rank DESC LIMIT 1),"
            " (SELECT count(*) FROM pg_tables WHERE schemaname = 'public');")
STEP_TIMEOUT = 20 * 60
# Live credentials and sessions: a restored backup must not revive them (D54, #196). Schema kept,
# rows not exported; web sessions and MCP connections are re-authenticated after a real restore.
TOKEN_TABLES = ("password_reset_token", "spring_session", "spring_session_attributes",
                "mcp_oauth_authorizations", "mcp_oauth_token_lookup",
                "mcp_authorization_flows", "mcp_rate_windows")
SERVICE_RULES = {
    # localhost only serves the CI end-to-end test (synthetic PostgreSQL with its own CA).
    "host": r"db\.[a-z0-9]{20}\.supabase\.co|aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com|localhost",
    "port": r"5432", "dbname": r"postgres", "user": r"oriens_backup_reader(\.[a-z0-9]{20})?",
    "sslmode": r"verify-full", "sslrootcert": r"/pg/root\.crt",
}


class BackupError(Exception):
    """Safe message: never contains credentials, connection strings or data."""


class SpaceError(BackupError):
    """Refused to protect the application's disk (min_free_bytes) or the backup budget."""


def load_config(path):
    check_private(path)
    config = json.loads(Path(path).read_text())
    missing = CONFIG_KEYS - config.keys()
    if missing:
        raise BackupError(f"config sem as chaves {sorted(missing)}")
    recipients = config["age_recipients"]
    if not (isinstance(recipients, list) and 1 <= len(recipients) <= 3 and all(
            isinstance(r, str) and re.fullmatch(r"age1[02-9ac-hj-np-z]{58}", r) for r in recipients)):
        raise BackupError("age_recipients precisa ter de 1 a 3 chaves públicas age1… (operação e recuperação)")
    if not re.fullmatch(r"postgres:17[\w.-]*@sha256:[0-9a-f]{64}", config["postgres_image"]):
        raise BackupError("postgres_image precisa ser postgres:17… fixada por digest")
    if set(config["retention_days"]) != set(KINDS) or not all(
            isinstance(days, int) and 1 <= days <= 90 for days in config["retention_days"].values()):
        raise BackupError("retention_days precisa ter database e uploads, de 1 a 90 dias")
    if not all(isinstance(config[key], int) and config[key] > 0
               for key in ("max_object_bytes", "max_total_bytes", "min_free_bytes")):
        raise BackupError("max_object_bytes, max_total_bytes e min_free_bytes precisam ser inteiros positivos")
    return config


def check_private(path):
    """Secrets and config must belong to the running user and be closed to group/others."""
    info = os.stat(path)
    if info.st_uid != os.geteuid() or info.st_mode & 0o077:
        raise BackupError(f"{path} precisa ser do usuário que executa e ter modo 0600/0700")


def check_postgres_dir(pg_dir):
    check_private(pg_dir)
    for name in ("pg_service.conf", "pgpass", "root.crt"):
        check_private(Path(pg_dir) / name)
    parser = configparser.ConfigParser(interpolation=None)
    try:
        parser.read_string((Path(pg_dir) / "pg_service.conf").read_text())
    except configparser.Error:
        raise BackupError("pg_service.conf ilegível") from None
    if parser.sections() != ["oriens"] or set(parser["oriens"]) != set(SERVICE_RULES):
        raise BackupError(f"pg_service.conf precisa de uma única seção [oriens] com {sorted(SERVICE_RULES)}")
    for key, rule in SERVICE_RULES.items():
        if not re.fullmatch(rule, parser["oriens"][key]):
            raise BackupError(f"pg_service.conf: {key} fora do permitido (verify-full, 5432, papel de leitura)")


def postgres_command(config, pg_dir, *args):
    # Host network: the Supabase direct connection is IPv6-only on Free and Docker's bridge has no IPv6.
    return ["docker", "run", "--rm", "--pull=never", "--network=host", "--read-only",
            "--cap-drop=ALL", "--security-opt=no-new-privileges", "--memory=512m", "--pids-limit=64",
            "--tmpfs=/tmp:size=16m", f"--volume={pg_dir}:/pg:ro",
            "--env=PGSERVICEFILE=/pg/pg_service.conf", "--env=PGPASSFILE=/pg/pgpass",
            "--env=PGSERVICE=oriens", "--env=PGCONNECT_TIMEOUT=10",
            "--env=PGOPTIONS=-c statement_timeout=900000 -c default_transaction_read_only=on",
            config["postgres_image"], *args]


def run(command, **kwargs):
    try:
        return subprocess.run(command, check=True, capture_output=True, timeout=STEP_TIMEOUT, **kwargs)
    except subprocess.CalledProcessError as exc:
        # Tool errors name objects/tables, never passwords (they live only in pgpass and credentials).
        detail = (exc.stderr or b"").decode(errors="replace").strip()[-300:]
        raise BackupError(f"{Path(command[0]).name} terminou com código {exc.returncode}: {detail}") from None
    except subprocess.TimeoutExpired:
        raise BackupError(f"{Path(command[0]).name} excedeu {STEP_TIMEOUT} s") from None


def pipe_to_age(producer, recipients, target, accepted=(0,)):
    """Stream producer stdout into age; the plaintext never touches the disk."""
    command = ["age", "--encrypt", *(arg for r in recipients for arg in ("--recipient", r)), "--output", str(target)]
    with subprocess.Popen(producer, stdout=subprocess.PIPE) as source:
        try:
            encrypt = subprocess.run(command,
                                     stdin=source.stdout, capture_output=True, timeout=STEP_TIMEOUT)
            source.stdout.close()
            code = source.wait(timeout=60)
        except subprocess.TimeoutExpired:
            source.kill()
            raise BackupError(f"{Path(producer[0]).name} ou age excedeu o tempo limite") from None
    if code not in accepted:
        raise BackupError(f"{Path(producer[0]).name} terminou com código {code}")
    if encrypt.returncode:
        raise BackupError(f"age terminou com código {encrypt.returncode}")
    return code


def sha256_file(path):
    sha = hashlib.sha256()
    with open(path, "rb") as source:
        for chunk in iter(lambda: source.read(1 << 20), b""):
            sha.update(chunk)
    return sha.hexdigest()


def dump_database(config, pg_dir, target):
    check_postgres_dir(pg_dir)
    out = run(postgres_command(config, pg_dir, "psql", "-X", "-At", "-F", "|", "-c", META_SQL))
    version, flyway, tables = out.stdout.decode().strip().split("|")
    if not version.startswith("17"):
        raise BackupError(f"servidor PostgreSQL {version}; este backup exige a major 17")
    pipe_to_age(postgres_command(config, pg_dir, "pg_dump", "--format=custom", "--compress=6",
                                 "--schema=public", "--no-owner", "--no-acl",
                                 *(f"--exclude-table-data=public.{table}" for table in TOKEN_TABLES)),
                config["age_recipients"], target)
    return {"server_version_num": version, "flyway_version": flyway, "public_tables": int(tables)}


def archive_uploads(config, source, target):
    source = Path(source)
    files = [path for path in source.rglob("*") if path.is_file() and not path.name.endswith(".part")]
    total = sum(path.stat().st_size for path in files)
    if total > config["max_object_bytes"]:
        raise BackupError(f"uploads somam {total} bytes, acima de max_object_bytes")
    # Exit 1 = a file changed while read; the API writes *.part and renames, so the copy stays usable.
    code = pipe_to_age(["tar", "--create", "--file=-", "--exclude=*.part", "--warning=no-file-changed",
                        f"--directory={source.parent}", source.name],
                       config["age_recipients"], target, accepted=(0, 1))
    return {"files": len(files), "plain_bytes": total, "changed_during_read": code == 1}


def write_metrics(metrics_dir, name, lines):
    target = Path(metrics_dir) / name
    fd, temporary = tempfile.mkstemp(dir=metrics_dir, prefix=".oriens-")
    with os.fdopen(fd, "w") as dest:
        dest.write("\n".join(lines) + "\n")
    os.chmod(temporary, 0o644)  # public numeric metrics only; node-exporter must read them
    os.replace(temporary, target)


def atomic_json(path, data):
    fd, temporary = tempfile.mkstemp(dir=Path(path).parent, prefix=".state-")
    with os.fdopen(fd, "w") as dest:
        json.dump(data, dest, indent=2)
        dest.flush()
        os.fsync(dest.fileno())
    os.replace(temporary, path)


def stored_bytes(root):
    return sum(path.stat().st_size for path in Path(root).rglob("*") if path.is_file() and not path.is_symlink())


def free_bytes(root):
    info = os.statvfs(root)
    return info.f_bavail * info.f_frsize


def points(root, kind):
    """Completed backup points of a kind, oldest first: (created_at, directory)."""
    found = []
    for entry in (Path(root) / kind).iterdir():
        match = ENTRY.fullmatch(entry.name)
        if match and entry.is_dir() and not entry.is_symlink():
            created = dt.datetime.strptime(match[1], "%Y%m%dT%H%M%SZ").replace(tzinfo=dt.timezone.utc)
            found.append((created, entry))
    return sorted(found)


def prune(root, kind, days, now):
    """Remove points older than the retention, but never the newest one: if backups keep failing,
    the last good copy must survive."""
    expired = [entry for created, entry in points(root, kind)[:-1] if now - created > dt.timedelta(days=days)]
    for entry in expired:
        shutil.rmtree(entry)
    return len(expired)


def ensure_space(config, root, needed):
    if free_bytes(root) - needed < config["min_free_bytes"]:
        raise SpaceError(f"o disco ficaria com menos de min_free_bytes livres ({needed} bytes previstos)")
    if stored_bytes(root) + needed > config["max_total_bytes"]:
        raise SpaceError(f"os backups passariam de max_total_bytes ({needed} bytes previstos)")


def backup_kind(kind, config, args, now, state):
    started = time.monotonic()
    root = Path(args.backup_dir)
    (root / kind).mkdir(mode=0o700, exist_ok=True)
    for leftover in (root / kind).glob(".staging-*"):  # a killed run; safe under the run lock
        shutil.rmtree(leftover, ignore_errors=True)
    prune(root, kind, config["retention_days"][kind], now)
    estimate = state.get(kind, {}).get("bytes", 64 << 20)
    ensure_space(config, root, estimate)
    # Staging inside the same directory: the final rename is atomic and never crosses filesystems.
    staging = Path(tempfile.mkdtemp(prefix=".staging-", dir=root / kind))
    try:
        target = staging / ARCHIVES[kind]
        source = (dump_database(config, args.pg_dir, target) if kind == "database"
                  else archive_uploads(config, args.uploads_dir, target))
        size = target.stat().st_size
        if size > config["max_object_bytes"]:
            raise BackupError(f"arquivo cifrado com {size} bytes, acima de max_object_bytes")
        if free_bytes(root) < config["min_free_bytes"] or stored_bytes(root) > config["max_total_bytes"]:
            raise SpaceError("o arquivo gravado deixaria o disco ou os backups acima do limite; descartado")
        sha256 = sha256_file(target)
        name = f"{now:%Y%m%dT%H%M%SZ}-{uuid.uuid4().hex[:8]}"
        manifest = {"kind": kind, "created_at": now.isoformat(), "archive": target.name, "bytes": size,
                    "sha256": sha256, "encryption": "age-x25519", "recipients": config["age_recipients"],
                    "source": source, "excluded_table_data": TOKEN_TABLES if kind == "database" else [],
                    "retention_days": config["retention_days"][kind]}
        (staging / "manifest.json").write_text(json.dumps(manifest, indent=2))
        for path in staging.iterdir():
            with open(path, "rb") as written:
                os.fsync(written.fileno())
        os.rename(staging, root / kind / name)
        directory = os.open(root / kind, os.O_RDONLY | os.O_DIRECTORY)  # persist the rename itself
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    finally:
        shutil.rmtree(staging, ignore_errors=True)
    # Again after the new point exists: the previously newest expired point can go now.
    prune(root, kind, config["retention_days"][kind], now)
    # sha256 also kept in the state file: the drill checks the manifest against it.
    return {"path": f"{kind}/{name}", "bytes": size, "sha256": sha256, "created_at": now.timestamp(),
            "duration": time.monotonic() - started}


def daily(args):
    config = load_config(args.config)
    state_dir = Path(args.state_dir)
    check_private(state_dir)
    check_private(args.backup_dir)
    with open(state_dir / "run.lock", "a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise BackupError("outro backup está em execução") from None
        return locked_daily(args, config, state_dir)


def locked_daily(args, config, state_dir):
    state_path = state_dir / "last.json"
    state = json.loads(state_path.read_text()) if state_path.exists() else {}
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    failed, blocked = list(KINDS), []
    try:
        for kind in KINDS:
            try:
                state[kind] = backup_kind(kind, config, args, now, state)
                failed.remove(kind)
                print(f"{kind}: {state[kind]['bytes']} bytes cifrados gravados em {state[kind]['path']}")
            except SpaceError as exc:
                blocked.append(kind)
                print(f"{kind}: recusado por espaço ({exc})", file=sys.stderr)
            except BackupError as exc:
                print(f"{kind}: falhou ({exc})", file=sys.stderr)
            except Exception as exc:  # noqa: BLE001 - one kind must not hide the other or the metrics
                print(f"{kind}: falhou (erro inesperado {type(exc).__name__})", file=sys.stderr)
    finally:
        # Always publish: a crash without metrics would only alert 26 h later through staleness.
        atomic_json(state_path, state)
        write_metrics(args.metrics_dir, "oriens_backup.prom",
                      metric_lines(config, args.backup_dir, state, failed, blocked, now))
    return 1 if failed else 0


def metric_lines(config, root, state, failed, blocked, now):
    lines = ["# Oriens backup: 1 = encrypted archive and manifest written to the local backup directory."]
    for kind in KINDS:
        lines.append(f'oriens_backup_success{{kind="{kind}"}} {0 if kind in failed else 1}')
        lines.append(f'oriens_backup_space_blocked{{kind="{kind}"}} {1 if kind in blocked else 0}')
        lines.append(f'oriens_backup_last_attempt_timestamp_seconds{{kind="{kind}"}} {now.timestamp():.0f}')
        if kind in state:
            lines.append(f'oriens_backup_last_success_timestamp_seconds{{kind="{kind}"}} '
                         f'{state[kind]["created_at"]:.0f}')
            lines.append(f'oriens_backup_size_bytes{{kind="{kind}"}} {state[kind]["bytes"]}')
            lines.append(f'oriens_backup_duration_seconds{{kind="{kind}"}} {state[kind]["duration"]:.1f}')
    lines += [f"oriens_backup_stored_bytes {stored_bytes(root)}",
              f"oriens_backup_max_total_bytes {config['max_total_bytes']}",
              f"oriens_backup_filesystem_avail_bytes {free_bytes(root)}",
              f"oriens_backup_min_free_bytes {config['min_free_bytes']}"]
    return lines


def check(args):
    """Offline validation of the installed configuration; used after the operator drops new files."""
    load_config(args.config)
    check_private(args.backup_dir)
    check_postgres_dir(args.pg_dir)
    print("configuração e credenciais válidas (nenhuma conexão feita)")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["daily", "check"])
    parser.add_argument("--config", default="/etc/oriens-backup/config.json")
    parser.add_argument("--pg-dir", default="/etc/oriens-backup/postgres")
    parser.add_argument("--state-dir", default="/var/lib/oriens-backup")
    parser.add_argument("--metrics-dir", default="/var/lib/node_exporter/textfile_collector")
    # Fixed by the unit, not by the operator-editable config: the job runs as root.
    parser.add_argument("--uploads-dir", default="/opt/oriens-uploads")
    parser.add_argument("--backup-dir", default="/var/backups/oriens")
    args = parser.parse_args(argv)
    os.umask(0o077)
    try:
        return check(args) if args.command == "check" else daily(args)
    except (BackupError, OSError, ValueError) as exc:
        print(f"backup recusado: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
