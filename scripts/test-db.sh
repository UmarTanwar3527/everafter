#!/usr/bin/env bash
# Disposable PostgreSQL cluster for database tests (migrations + RLS) when Docker / `supabase start`
# is not available. Data lives in .tmp/test-db (git-ignored) and is safe to delete at any time.
#
#   scripts/test-db.sh start   # initialise (first run) and start on port 54329
#   scripts/test-db.sh stop    # stop the cluster
#   scripts/test-db.sh reset   # stop and delete all data
#
# Requires PostgreSQL 15+ server binaries (initdb, pg_ctl) on PATH, e.g. `brew install postgresql@16`.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="$ROOT/.tmp/test-db"
PORT="${TEST_DB_PORT:-54329}"
LOG_FILE="$ROOT/.tmp/test-db.log"
# macOS: the postmaster refuses to start without a valid locale in the environment.
export LC_ALL=C

command -v initdb >/dev/null || { echo "initdb not found — install PostgreSQL 15+ server binaries" >&2; exit 1; }

case "${1:-start}" in
  start)
    mkdir -p "$ROOT/.tmp"
    if [ ! -f "$DATA_DIR/PG_VERSION" ]; then
      initdb --pgdata "$DATA_DIR" --username postgres --auth trust --encoding UTF8 --locale C >/dev/null
    fi
    if pg_ctl --pgdata "$DATA_DIR" status >/dev/null 2>&1; then
      echo "Test database already running on port $PORT"
    else
      # Listen on localhost only; unix socket kept inside the data directory.
      pg_ctl --pgdata "$DATA_DIR" --log "$LOG_FILE" --wait \
        -o "-p $PORT -k $DATA_DIR -c listen_addresses=localhost -c fsync=off" start >/dev/null
      echo "Test database started: postgres://postgres@localhost:$PORT/postgres"
    fi
    ;;
  stop)
    pg_ctl --pgdata "$DATA_DIR" --wait stop >/dev/null 2>&1 && echo "Test database stopped" || echo "Test database not running"
    ;;
  reset)
    pg_ctl --pgdata "$DATA_DIR" --wait stop >/dev/null 2>&1 || true
    rm -rf -- "$DATA_DIR"
    echo "Test database data removed"
    ;;
  *)
    echo "usage: $0 start|stop|reset" >&2
    exit 1
    ;;
esac
