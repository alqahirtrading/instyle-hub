#!/usr/bin/env bash
# Migrate auth + public DATA from OLD Supabase → NEW Supabase.
# Requires: OLD_DB and NEW_DB env vars.
# Optional: SKIP_DUMP=1 to reuse existing dump.
set -euo pipefail

if [[ -z "${OLD_DB:-}" || -z "${NEW_DB:-}" ]]; then
  echo "ERROR: Set OLD_DB and NEW_DB first."
  exit 1
fi

PG_BIN=""
for candidate in \
  /opt/homebrew/opt/postgresql@17/bin \
  /usr/local/opt/postgresql@17/bin \
  ""; do
  if [[ -n "$candidate" && -x "$candidate/pg_dump" ]]; then
    PG_BIN="$candidate"
    break
  fi
done

if [[ -n "$PG_BIN" ]]; then
  PG_DUMP="$PG_BIN/pg_dump"
  PSQL="$PG_BIN/psql"
else
  PG_DUMP="$(command -v pg_dump)"
  PSQL="$(command -v psql)"
fi

echo "==> Using: $($PG_DUMP --version)"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MIGRATE_DIR="${MIGRATE_DIR:-$HOME/supabase-migrate}"
mkdir -p "$MIGRATE_DIR"
DATA_FILE="${DATA_FILE:-$MIGRATE_DIR/data.sql}"
FILTERED_FILE="${FILTERED_FILE:-$MIGRATE_DIR/data_filtered.sql}"

if [[ "${SKIP_DUMP:-0}" != "1" ]]; then
  echo "==> Dumping auth + public data from OLD project..."
  "$PG_DUMP" "$OLD_DB" \
    --data-only \
    --no-owner \
    --no-acl \
    --schema=auth \
    --schema=public \
    --exclude-table=auth.schema_migrations \
    --exclude-table=auth.instances \
    --format=plain \
    --file="$DATA_FILE"
else
  echo "==> SKIP_DUMP=1 — reusing $DATA_FILE"
  [[ -f "$DATA_FILE" ]] || { echo "ERROR: missing $DATA_FILE"; exit 1; }
fi

echo "==> Filtering protected auth system tables..."
python3 "$SCRIPT_DIR/filter_auth_migrations.py" "$DATA_FILE" "$FILTERED_FILE"

echo "==> Ensuring sequences exist on NEW project..."
"$PSQL" "$NEW_DB" --variable ON_ERROR_STOP=1 <<'SQL'
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq START WITH 1;
CREATE SEQUENCE IF NOT EXISTS public.center_point_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.delivery_price_tiers_id_seq;
SQL

echo "==> Clearing existing rows on NEW project (so COPY won't hit duplicates)..."
"$PSQL" "$NEW_DB" --variable ON_ERROR_STOP=1 <<'SQL'
SET session_replication_role = replica;

-- Clear all public tables
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('TRUNCATE TABLE public.%I CASCADE', r.tablename);
  END LOOP;
END $$;

-- Clear auth users (+ dependent auth rows via CASCADE)
TRUNCATE TABLE auth.users CASCADE;

-- Best-effort clear of other auth data tables (ignore if missing/denied)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'audit_log_entries',
    'flow_state',
    'refresh_tokens',
    'one_time_tokens',
    'sso_providers',
    'saml_providers',
    'saml_relay_states',
    'sso_domains',
    'oauth_clients',
    'oauth_authorizations',
    'oauth_client_states',
    'oauth_consents',
    'webauthn_challenges',
    'webauthn_credentials',
    'custom_oauth_providers'
  ]
  LOOP
    BEGIN
      EXECUTE format('TRUNCATE TABLE auth.%I CASCADE', t);
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'skip auth.%: %', t, SQLERRM;
    END;
  END LOOP;
END $$;
SQL

echo "==> Restoring into NEW project..."
"$PSQL" "$NEW_DB" \
  --single-transaction \
  --variable ON_ERROR_STOP=1 \
  --command 'SET session_replication_role = replica' \
  --file="$FILTERED_FILE"

echo "==> Done. Check new project → Authentication → Users (expect ~622)."
