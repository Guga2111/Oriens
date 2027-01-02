#!/usr/bin/env bash
# Runs Playwright against a disposable copy of production: the API image built from this tree, PostgreSQL 17 and
# the built SPA behind the versioned Nginx vhost, at https://localhost. The environment is always destroyed.
#
# Usage (from anywhere):  scripts/e2e.sh [playwright test arguments]
#   scripts/e2e.sh smoke.spec.ts --project=desktop
# Needs Docker, openssl, free ports 443 and 8080, `bun ci` and `bun run playwright install chromium` in apps/client.
set -euo pipefail
cd "$(dirname "$0")/.."

E2E_STATE="$(mktemp -d)"
E2E_DB_PASSWORD="$(openssl rand -hex 24)"
E2E_SIGNING_SECRET="$(openssl rand -hex 32)"
E2E_MCP_PASSWORD="$(openssl rand -hex 24)"
E2E_MCP_SALT="$(openssl rand -hex 16)"
export E2E_STATE E2E_DB_PASSWORD E2E_SIGNING_SECRET E2E_MCP_PASSWORD E2E_MCP_SALT
compose=(docker compose -f ops/compose/docker-compose.e2e.yml)

finish() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ]; then
    mkdir -p apps/client/test-results
    "${compose[@]}" logs --no-color > apps/client/test-results/stack.log 2>&1 || true
  fi
  "${compose[@]}" down --volumes --remove-orphans || status=1
  rm -rf -- "$E2E_STATE"
  exit "$status"
}
trap finish EXIT
trap 'exit 130' INT TERM

# Only the domain changes in the vhost. With localhost, a broken setup can never reach production.
host=oriens.luisgosampaio.com
sed "s/${host//./\\.}/localhost/g" ops/nginx/oriens.conf > "$E2E_STATE/oriens.conf"
tls="$E2E_STATE/letsencrypt"
mkdir -p "$tls/live/localhost"
echo 'ssl_protocols TLSv1.2 TLSv1.3;' > "$tls/options-ssl-nginx.conf"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -addext subjectAltName=DNS:localhost \
  -keyout "$tls/live/localhost/privkey.pem" -out "$tls/live/localhost/fullchain.pem" 2>/dev/null
openssl dhparam -dsaparam -out "$tls/ssl-dhparams.pem" 2048 2>/dev/null

# E2E_M2 (CI only) seeds the build with a restored Maven home.
docker build ${E2E_M2:+--build-context "m2=$E2E_M2"} --tag oriens-api:e2e apps/api &
image=$!
# The suite also covers the screens that are still off in production.
VITE_HEALTH_ENABLED=true bun run --cwd apps/client build
wait "$image"
"${compose[@]}" up --detach --wait --wait-timeout 180

# ALPN gives h2 to who offers it and keeps serving who only speaks HTTP/1.1 (#181).
for version in 2 1.1; do
  got="$(curl -sS "--http$version" --noproxy '*' --cacert "$tls/live/localhost/fullchain.pem" \
    -o /dev/null -w '%{http_version} %{http_code}' https://localhost/)"
  [ "$got" = "$version 200" ] || { echo "Expected HTTP/$version and 200, got: $got" >&2; exit 1; }
done

# A subshell keeps the cleanup at the repository root.
(
  cd apps/client
  E2E_BASE_URL=https://localhost E2E_MCP_ORIGIN=https://localhost E2E_API_BASE_URL=http://localhost:8080 \
    bun run playwright test "$@"
)

# Test setup talks to the API directly, so every API call in the Nginx log came from the browser (#178).
calls="$("${compose[@]}" logs --no-color --no-log-prefix nginx | grep -oE '"[A-Z]+ /api/[^ ]*' || true)"
if grep -vE ' /api/(v1|profile-pictures|projects-pictures)/' <<< "$calls"; then
  echo 'The client called the API outside /api/v1.' >&2
  exit 1
fi
grep -q ' /api/v1/' <<< "$calls" || { echo 'No API call found in the Nginx log.' >&2; exit 1; }
