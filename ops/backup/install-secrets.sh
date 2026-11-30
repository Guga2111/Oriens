#!/bin/bash
# Run by the operator through sudo, without arguments. Moves the files dropped in the operator's
# inbox (/var/lib/oriens-backup-inbox) into /etc/oriens-backup (root, 0600), validates them offline and removes the drop.
# Each file is first renamed into a root-only staging directory (mv never follows a symlink), so the
# operator cannot swap it for a link to a system file between the check and the copy.
set -euo pipefail
umask 077
# Root-owned (root:oriens-backup-op 0770), outside the operator's home: the directory cannot be swapped.
INBOX=/var/lib/oriens-backup-inbox
DEST=/etc/oriens-backup
if [[ -L $INBOX || ! -d $INBOX || $(stat -c %U:%G:%a "$INBOX") != root:oriens-backup-op:770 ]]; then
  echo "inbox inválido: $INBOX precisa ser diretório root:oriens-backup-op 0770, sem link" >&2
  exit 1
fi
STAGING=$(mktemp -d /var/lib/oriens-backup/inbox-XXXXXX)
trap 'rm -rf -- "$STAGING"' EXIT
declare -A TARGETS=([config.json]=$DEST [r2.credentials]=$DEST [pg_service.conf]=$DEST/postgres
                    [pgpass]=$DEST/postgres [root.crt]=$DEST/postgres)
moved=0
for name in "${!TARGETS[@]}"; do
  [[ -e $INBOX/$name || -L $INBOX/$name ]] || continue
  mv -- "$INBOX/$name" "$STAGING/$name"
  if [[ -L $STAGING/$name || ! -f $STAGING/$name ]]; then
    echo "$name recusado: precisa ser um arquivo comum" >&2
    exit 1
  fi
  install -o root -g root -m 600 "$STAGING/$name" "${TARGETS[$name]}/$name"
  moved=$((moved + 1))
done
echo "$moved arquivo(s) instalado(s)."
/usr/bin/python3 /opt/oriens-backup/oriens_backup.py check
