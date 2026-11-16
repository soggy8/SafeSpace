#!/bin/sh
set -eu
cd "$(dirname "$0")/../server"
export DATABASE_URL="${DATABASE_URL:-postgresql+psycopg://safespace:safespace@localhost:5433/safespace_e2e}"
export SECRET_KEY="${SECRET_KEY:-test-secret}"
export COOKIE_SECURE=false
export PUBLIC_URL="${PUBLIC_URL:-http://127.0.0.1:5055}"
.venv/bin/python -m safespace.e2e_seed >/dev/null
exec .venv/bin/gunicorn -w 1 -b 127.0.0.1:5055 safespace.wsgi:app
