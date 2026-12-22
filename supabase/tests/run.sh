#!/usr/bin/env bash
# Applies every migration to a throwaway local Postgres and runs the access checks. Needs PostgreSQL installed.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
bin=$(pg_config --bindir 2>/dev/null || ls -d /usr/lib/postgresql/*/bin | tail -1)
dir=$(mktemp -d)
as() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/sh -c "$1"; else sh -c "$1"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$dir"
trap 'as "$bin/pg_ctl -D $dir/db stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
as "$bin/initdb -D $dir/db -U postgres" >/dev/null
as "$bin/pg_ctl -D $dir/db -o \"-k $dir -c listen_addresses=''\" -l $dir/log start" >/dev/null
sql() { "$bin/psql" -X -q -v ON_ERROR_STOP=1 -h "$dir" -U postgres -d postgres "$@"; }
sql < "$here/stubs.sql"
for m in "$here"/../migrations/*.sql; do sql < "$m" >/dev/null; sql < "$m" >/dev/null; done   # twice: each says it is safe to re-run
sql < "$here/course_sharing.sql" >/dev/null
echo "course sharing: all checks passed"
