#!/bin/bash
# CI only: synthetic PostgreSQL 17 with TLS (verify-full against a throwaway CA), every repository
# migration, a Flyway history, one synthetic user/attachment and the production reader role.
set -euo pipefail
IMAGE=$1 OUT=$2 ATTACHMENT=$3
ROOT=$(git rev-parse --show-toplevel)
mkdir -p "$OUT/certs" "$OUT/pg"
cd "$OUT/certs"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 1 -subj '/CN=oriens-ci-ca' -keyout ca.key -out ca.crt 2>/dev/null
openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -subj '/CN=localhost' -keyout server.key -out server.csr 2>/dev/null
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 1 \
  -extfile <(printf 'subjectAltName=DNS:localhost') -out server.crt 2>/dev/null
sudo chown 70:70 server.key server.crt && sudo chmod 600 server.key
docker run --detach --name oriens-backup-e2e --publish 127.0.0.1:5432:5432 \
  --volume "$OUT/certs:/certs:ro" --env POSTGRES_PASSWORD="$(openssl rand -hex 16)" "$IMAGE" \
  -c ssl=on -c ssl_cert_file=/certs/server.crt -c ssl_key_file=/certs/server.key >/dev/null
for _ in $(seq 120); do
  docker exec oriens-backup-e2e pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1 && break
  sleep 0.5
done
sql() { docker exec -i oriens-backup-e2e psql -X -q -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
MIGRATIONS="$ROOT/apps/api/src/main/resources/db/migration/postgresql"
ordered=$(cd "$MIGRATIONS" && printf '%s\n' V*__*.sql | sort -t_ -k1.2n)
while read -r file; do
  sql --single-transaction < "$MIGRATIONS/$file"  # Flyway runs each file in one transaction
done <<< "$ordered"
versions=$(sed -E 's/^V([0-9]+)__.*/\1/' <<< "$ordered" | paste -sd' ')
sql <<SQL
CREATE TABLE flyway_schema_history (installed_rank int PRIMARY KEY, version varchar(50), success boolean NOT NULL);
INSERT INTO flyway_schema_history SELECT row_number() OVER (), v, true FROM unnest(string_to_array('$versions', ' ')) v;
INSERT INTO users (name, email, password, created_at, role) VALUES ('Synthetic', 'synthetic@example.test', 'x', now(), 'USER');
INSERT INTO task_attachments (id, task_id, user_id, kind, content_type, bytes)
  VALUES ('$ATTACHMENT', 1, 1, 'image', 'image/png', 1234);
SQL
sql < "$ROOT/ops/backup/reader-role.sql"
password=$(openssl rand -hex 16)
sql -c "ALTER ROLE oriens_backup_reader PASSWORD '$password'"
# The reader has no write privilege even without its read-only default.
if sql -c "SET ROLE oriens_backup_reader; INSERT INTO users (name, email, password, created_at, role) VALUES ('x','y','z',now(),'USER')" 2>/dev/null; then
  echo 'reader role can write' >&2; exit 1
fi
cp ca.crt "$OUT/pg/root.crt"
printf '[oriens]\nhost=localhost\nport=5432\ndbname=postgres\nuser=oriens_backup_reader\nsslmode=verify-full\nsslrootcert=/pg/root.crt\n' > "$OUT/pg/pg_service.conf"
printf 'localhost:5432:postgres:oriens_backup_reader:%s\n' "$password" > "$OUT/pg/pgpass"
chmod 600 "$OUT/pg/"*
