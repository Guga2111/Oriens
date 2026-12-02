#!/usr/bin/env bash
# Runs PostgreSQL integration tests through Maven. Testcontainers starts one PostgreSQL 17 container per run
# (TestDatabase, D33) and every @PostgresTest class gets its own empty database migrated by Flyway.
#
# Usage (from anywhere):  scripts/postgres-tests.sh [TestClass ...]
# Name classes simply (WorkApiPostgresTest), qualified, or as Class#method.
# Without arguments it runs McpP2/P3/P4PostgresTest: the CI test-api job (./mvnw test) runs every other class,
# so together the two jobs run each test once. Pass class names (or '*PostgresTest') to choose others.
# Without Docker, point ORIENS_TEST_POSTGRES_URL at a loopback server (jdbc:postgresql://127.0.0.1:PORT/postgres).
# Browser/client proofs keep their own opt-in variables (e.g. P5_BROWSER_PROOF=1, MCP_CLIENT_PROOF=1).
set -euo pipefail
cd "$(dirname "$0")/../apps/api"

tests=("$@")
[ ${#tests[@]} -eq 0 ] && tests=(McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest)
selection=$(IFS=,; echo "${tests[*]}")
rm -rf target/surefire-reports
./mvnw -B test -Dtest="$selection" -Dsurefire.failIfNoSpecifiedTests=false
# A misspelled class name matches nothing and Maven still succeeds: require a report for each named class.
for test in "${tests[@]}"; do
  [[ "$test" == *[*?!]* ]] && continue
  class="${test%%#*}"; class="${class##*.}" # accepts Class, package.Class and Class#method
  if ! compgen -G "target/surefire-reports/TEST-*.${class}.xml" >/dev/null; then
    echo "No tests ran for ${test}: check the class name." >&2
    exit 1
  fi
done
echo "PostgreSQL tests passed: ${tests[*]}"
