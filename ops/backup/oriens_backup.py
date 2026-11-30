#!/usr/bin/env python3
"""Daily encrypted Oriens backup (database + uploads) to a private R2 bucket.

Standard library only. External tools: docker (pinned postgres:17 image), age, tar, AWS CLI v2.
Credentials stay in root-only files; nothing secret is passed on a command line or printed.
"""
import argparse
import base64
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
CONFIG_KEYS = {"endpoint_url", "bucket", "age_recipient", "postgres_image",
               "max_object_bytes", "max_projected_storage_bytes", "retention_days"}
META_SQL = ("SELECT current_setting('server_version_num'),"
            " (SELECT version FROM public.flyway_schema_history WHERE success"
            "  ORDER BY installed_rank DESC LIMIT 1),"
            " (SELECT count(*) FROM pg_tables WHERE schemaname = 'public');")
STEP_TIMEOUT = 20 * 60


class BackupError(Exception):
    """Safe message: never contains credentials, connection strings or data."""


def load_config(path):
    check_private(path)
    config = json.loads(Path(path).read_text())
    missing = CONFIG_KEYS - config.keys()
    if missing:
        raise BackupError(f"config sem as chaves {sorted(missing)}")
    if not re.fullmatch(r"https://[0-9a-f]{32}\.r2\.cloudflarestorage\.com", config["endpoint_url"]):
        raise BackupError("endpoint_url precisa ser https://<ACCOUNT_ID>.r2.cloudflarestorage.com")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,61}[a-z0-9]", config["bucket"]):
        raise BackupError("bucket inválido")
    if not re.fullmatch(r"age1[02-9ac-hj-np-z]{58}", config["age_recipient"]):
        raise BackupError("age_recipient precisa ser uma chave pública age1…")
    if not re.fullmatch(r"postgres:17[\w.-]*@sha256:[0-9a-f]{64}", config["postgres_image"]):
        raise BackupError("postgres_image precisa ser postgres:17… fixada por digest")
    if set(config["retention_days"]) != set(KINDS):
        raise BackupError("retention_days precisa ter database e uploads")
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
    service = (Path(pg_dir) / "pg_service.conf").read_text()
    settings = dict(line.strip().split("=", 1) for line in service.splitlines()
                    if "=" in line and not line.lstrip().startswith("#"))
    settings = {key.strip(): value.strip() for key, value in settings.items()}
    if settings.get("sslmode") != "verify-full" or settings.get("port") != "5432":
        raise BackupError("pg_service.conf exige sslmode=verify-full e porta 5432 (direta ou session pooler)")
    if "password" in settings:
        raise BackupError("a senha fica só no pgpass, não no pg_service.conf")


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


def pipe_to_age(producer, recipient, target, accepted=(0,)):
    """Stream producer stdout into age; the plaintext never touches the disk."""
    with subprocess.Popen(producer, stdout=subprocess.PIPE) as source:
        encrypt = subprocess.run(["age", "--encrypt", "--recipient", recipient, "--output", str(target)],
                                 stdin=source.stdout, capture_output=True, timeout=STEP_TIMEOUT)
        source.stdout.close()
        code = source.wait(timeout=60)
    if code not in accepted:
        raise BackupError(f"{Path(producer[0]).name} terminou com código {code}")
    if encrypt.returncode:
        raise BackupError(f"age terminou com código {encrypt.returncode}")
    return code


def digests(path):
    sha, md5 = hashlib.sha256(), hashlib.md5()
    with open(path, "rb") as source:
        for chunk in iter(lambda: source.read(1 << 20), b""):
            sha.update(chunk)
            md5.update(chunk)
    return sha.hexdigest(), base64.b64encode(md5.digest()).decode()


def dump_database(config, pg_dir, target):
    check_postgres_dir(pg_dir)
    out = run(postgres_command(config, pg_dir, "psql", "-X", "-At", "-F", "|", "-c", META_SQL))
    version, flyway, tables = out.stdout.decode().strip().split("|")
    if not version.startswith("17"):
        raise BackupError(f"servidor PostgreSQL {version}; este backup exige a major 17")
    pipe_to_age(postgres_command(config, pg_dir, "pg_dump", "--format=custom", "--compress=6",
                                 "--schema=public", "--no-owner", "--no-acl"),
                config["age_recipient"], target)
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
                       config["age_recipient"], target, accepted=(0, 1))
    return {"files": len(files), "plain_bytes": total, "changed_during_read": code == 1}


class Bucket:
    def __init__(self, config, credentials):
        check_private(credentials)
        self.base = ["aws", "s3api", "--endpoint-url", config["endpoint_url"], "--no-cli-pager",
                     "--output", "json"]
        self.bucket = config["bucket"]
        # Retries are explicit and bounded here; AWS CLI retries are disabled.
        self.env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "AWS_SHARED_CREDENTIALS_FILE": str(credentials),
                    "AWS_CONFIG_FILE": os.devnull, "AWS_DEFAULT_REGION": "auto", "AWS_MAX_ATTEMPTS": "1",
                    "AWS_REQUEST_CHECKSUM_CALCULATION": "when_required"}

    def put(self, key, path, md5):
        size = os.path.getsize(path)
        for attempt in (1, 2):
            try:
                run(self.base + ["put-object", "--bucket", self.bucket, "--key", key, "--body", str(path),
                                 "--content-md5", md5], env=self.env)
                head = json.loads(run(self.base + ["head-object", "--bucket", self.bucket, "--key", key],
                                      env=self.env).stdout)
                if head.get("ContentLength") != size:
                    raise BackupError("tamanho remoto difere do local")
                return
            except BackupError:
                if attempt == 2:
                    raise
                time.sleep(30)

    def get(self, key, path):
        run(self.base + ["get-object", "--bucket", self.bucket, "--key", key, str(path)], env=self.env)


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


def projected_storage(config, state):
    return sum(state[kind]["bytes"] * config["retention_days"][kind] for kind in KINDS if kind in state)


def backup_kind(kind, config, args, bucket, staging, now, state):
    started = time.monotonic()
    target = staging / ("oriens.dump.age" if kind == "database" else "uploads.tar.age")
    source = (dump_database(config, args.pg_dir, target) if kind == "database"
              else archive_uploads(config, args.uploads_dir, target))
    size = target.stat().st_size
    if size > config["max_object_bytes"]:
        raise BackupError(f"arquivo cifrado com {size} bytes, acima de max_object_bytes")
    if projected_storage(config, {**state, kind: {"bytes": size}}) > config["max_projected_storage_bytes"]:
        raise BackupError("retenção projetada passaria de max_projected_storage_bytes; nada foi enviado")
    sha256, md5 = digests(target)
    prefix = f"{kind}/daily/{now:%Y-%m-%d}/{uuid.uuid4()}"
    manifest = {"kind": kind, "created_at": now.isoformat(), "object": f"{prefix}/{target.name}",
                "bytes": size, "sha256": sha256, "encryption": "age-x25519",
                "recipient": config["age_recipient"], "source": source,
                "retention_days": config["retention_days"][kind]}
    manifest_path = staging / f"{kind}.manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2))
    bucket.put(manifest["object"], target, md5)
    bucket.put(f"{prefix}/manifest.json", manifest_path, digests(manifest_path)[1])
    return {"manifest": f"{prefix}/manifest.json", "bytes": size, "created_at": now.timestamp(),
            "duration": time.monotonic() - started}


def daily(args):
    config = load_config(args.config)
    state_dir = Path(args.state_dir)
    check_private(state_dir)
    with open(state_dir / "run.lock", "a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise BackupError("outro backup está em execução") from None
        return locked_daily(args, config, state_dir)


def locked_daily(args, config, state_dir):
    state_path = state_dir / "last.json"
    state = json.loads(state_path.read_text()) if state_path.exists() else {}
    bucket = Bucket(config, args.credentials)
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    results, failed = {}, []
    staging = Path(tempfile.mkdtemp(prefix="staging-", dir=state_dir))
    try:
        for kind in KINDS:
            try:
                results[kind] = backup_kind(kind, config, args, bucket, staging, now, state)
                state[kind] = results[kind]
                print(f"{kind}: {results[kind]['bytes']} bytes cifrados enviados e conferidos")
            except BackupError as exc:
                failed.append(kind)
                print(f"{kind}: falhou ({exc})", file=sys.stderr)
    finally:
        shutil.rmtree(staging, ignore_errors=True)
    atomic_json(state_path, state)
    projected = projected_storage(config, state)
    lines = ["# Oriens backup: 1 = archive and manifest uploaded and size-verified."]
    for kind in KINDS:
        lines.append(f'oriens_backup_success{{kind="{kind}"}} {0 if kind in failed else 1}')
        lines.append(f'oriens_backup_last_attempt_timestamp_seconds{{kind="{kind}"}} {now.timestamp():.0f}')
        if kind in state:
            lines.append(f'oriens_backup_last_success_timestamp_seconds{{kind="{kind}"}} '
                         f'{state[kind]["created_at"]:.0f}')
            lines.append(f'oriens_backup_size_bytes{{kind="{kind}"}} {state[kind]["bytes"]}')
            lines.append(f'oriens_backup_duration_seconds{{kind="{kind}"}} {state[kind]["duration"]:.1f}')
    lines.append(f"oriens_backup_projected_storage_bytes {projected}")
    write_metrics(args.metrics_dir, "oriens_backup.prom", lines)
    return 1 if failed else 0


def check(args):
    """Offline validation of the installed configuration; used after the operator drops new files."""
    load_config(args.config)
    check_private(args.credentials)
    check_postgres_dir(args.pg_dir)
    print("configuração e credenciais válidas (nenhuma conexão feita)")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["daily", "check"])
    parser.add_argument("--config", default="/etc/oriens-backup/config.json")
    parser.add_argument("--credentials", default="/etc/oriens-backup/r2.credentials")
    parser.add_argument("--pg-dir", default="/etc/oriens-backup/postgres")
    parser.add_argument("--state-dir", default="/var/lib/oriens-backup")
    parser.add_argument("--metrics-dir", default="/var/lib/node_exporter/textfile_collector")
    # Fixed by the unit, not by the operator-editable config: the job runs as root.
    parser.add_argument("--uploads-dir", default="/opt/oriens-uploads")
    args = parser.parse_args(argv)
    os.umask(0o077)
    try:
        return check(args) if args.command == "check" else daily(args)
    except (BackupError, OSError, ValueError) as exc:
        print(f"backup recusado: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
