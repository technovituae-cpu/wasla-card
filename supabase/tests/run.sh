#!/bin/bash
# Runs the database tests on a throwaway local Postgres database.
set -e
cd "$(dirname "$0")"
su postgres -c "dropdb --if-exists wasla_test; createdb wasla_test"
su postgres -c "psql -q -d wasla_test -v ON_ERROR_STOP=1 -f 00_supabase_stub.sql -f ../migrations/0001_wasla_core.sql" >/dev/null
for f in ../migrations/0*.sql; do [ "$f" = "../migrations/0001_wasla_core.sql" ] || su postgres -c "psql -q -d wasla_test -v ON_ERROR_STOP=1 -f $f" >/dev/null; done
su postgres -c "psql -q -d wasla_test -f core_test.sql" 2>&1 | grep -E "PASS|FAIL|ERROR|DONE"
