#!/usr/bin/env bash
# Rebuilds a throwaway Postgres database from scratch, applies every migration in order,
# then runs the SQL test files. Uses a small Supabase stub (auth schema + API roles).
#
#   DATABASE_URL=postgres://postgres@localhost:54322/postgres scripts/db-test.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_URL="${DATABASE_URL:-postgres://postgres@localhost:54322/postgres}"
DB_NAME="${TEST_DB_NAME:-pharmacy_os_test}"
TEST_URL="${ADMIN_URL%/*}/${DB_NAME}"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

echo "==> Recreating ${DB_NAME}"
"${PSQL[@]}" "$ADMIN_URL" -c "drop database if exists ${DB_NAME} with (force)" -c "create database ${DB_NAME}"

echo "==> Supabase stub"
"${PSQL[@]}" "$TEST_URL" -f "$ROOT/supabase/tests/support/supabase_stub.sql"

for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "==> migrate $(basename "$f")"
  "${PSQL[@]}" "$TEST_URL" -f "$f"
done

status=0
for f in "$ROOT"/supabase/tests/[0-9]*.sql; do
  echo "==> test $(basename "$f")"
  if ! "${PSQL[@]}" "$TEST_URL" -o /dev/null -f "$f" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'; then
    status=1
  fi
done

if [ "$status" -ne 0 ]; then
  echo "SQL tests FAILED"; exit 1
fi
echo "SQL tests passed"
