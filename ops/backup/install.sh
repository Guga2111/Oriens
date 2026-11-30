#!/bin/bash
# Stages the reviewed tooling and units only. Never writes credentials, never enables or starts the timer.
set -euo pipefail
umask 077
[[ $EUID -eq 0 ]] || { echo 'Execute como root na VPS.' >&2; exit 1; }
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
IMAGE='postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73'
command -v python3 >/dev/null
command -v docker >/dev/null
command -v age >/dev/null || { echo 'Instale o age: apt-get install age' >&2; exit 1; }
aws --version 2>&1 | grep -q '^aws-cli/2\.' || { echo 'AWS CLI v2 ausente' >&2; exit 1; }
# The job runs with --pull=never: stage the reviewed digest here, outside the backup window.
docker image inspect "$IMAGE" >/dev/null 2>&1 || docker pull "$IMAGE"
install -d -m 700 /opt/oriens-backup /etc/oriens-backup /etc/oriens-backup/postgres /var/lib/oriens-backup
install -d -m 755 /var/lib/node_exporter/textfile_collector
install -m 700 "$BASE/oriens_backup.py" "$BASE/restore_drill.py" /opt/oriens-backup/
install -m 644 "$BASE"/systemd/oriens-backup.{service,timer} /etc/systemd/system/
systemctl daemon-reload
echo 'Ferramentas instaladas sem ativação. Siga ops/backup/README.md para credenciais e ensaio.'
