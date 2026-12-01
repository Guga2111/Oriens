#!/bin/bash
# Run by root (the CEO) from a checkout of the reviewed SHA. Stages tooling, units, the restricted
# operator account and its sudo rules. Never writes credentials, never enables or starts the timer.
set -euo pipefail
umask 077
[[ $EUID -eq 0 ]] || { echo 'Execute como root na VPS.' >&2; exit 1; }
BASE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
IMAGE='postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73'
OPERATOR=oriens-backup-op
command -v python3 >/dev/null
command -v docker >/dev/null
command -v age >/dev/null || { echo 'Instale o age: apt-get install age' >&2; exit 1; }
# The job runs with --pull=never: stage the reviewed digest here, outside the backup window.
docker image inspect "$IMAGE" >/dev/null 2>&1 || docker pull "$IMAGE"
# Operator: SSH key only, no password, not in the docker/sudo/adm groups.
id "$OPERATOR" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$OPERATOR"
passwd --lock "$OPERATOR" >/dev/null
install -d -m 700 -o "$OPERATOR" -g "$OPERATOR" "/home/$OPERATOR/.ssh"
# Root-owned inbox (the operator writes files, cannot swap the directory), on the same filesystem as
# /var/lib/oriens-backup so install-secrets.sh's mv is a rename.
install -d -m 770 -o root -g "$OPERATOR" /var/lib/oriens-backup-inbox
# /var/backups/oriens: root-only local copies (the only off-VPS copy is the weekly Hostinger snapshot).
install -d -m 700 /opt/oriens-backup /etc/oriens-backup /etc/oriens-backup/postgres /var/lib/oriens-backup \
  /var/backups/oriens
install -d -m 755 /var/lib/node_exporter/textfile_collector
install -m 700 "$BASE/oriens_backup.py" "$BASE/restore_drill.py" "$BASE/install-secrets.sh" /opt/oriens-backup/
install -m 644 "$BASE"/systemd/oriens-backup{,-drill}.service "$BASE/systemd/oriens-backup.timer" /etc/systemd/system/
install -m 644 "$BASE/systemd/oriens-backup.tmpfiles" /etc/tmpfiles.d/oriens-backup.conf
rules=$(mktemp)
install -m 440 "$BASE/sudoers" "$rules"
visudo -cf "$rules" >/dev/null
mv "$rules" /etc/sudoers.d/oriens-backup
systemd-tmpfiles --create /etc/tmpfiles.d/oriens-backup.conf
systemctl daemon-reload
echo 'Ferramentas, unidades e operador instalados sem ativação. Siga ops/backup/README.md.'
