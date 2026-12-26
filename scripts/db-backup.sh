#!/usr/bin/env bash
set -euo pipefail

DATABASE_URL="${1:-${DATABASE_URL:-}}"
OUT_DIR="${2:-./backups}"

if [[ -z "$DATABASE_URL" ]]; then
  echo "Usage: $0 <DATABASE_URL> [OUT_DIR]" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${OUT_DIR}/alamer_juices_${STAMP}.dump"

echo "Creating PostgreSQL backup at ${OUT_FILE}..."
pg_dump --format=custom --no-owner --no-acl --file="${OUT_FILE}" "${DATABASE_URL}"
echo "Backup completed: ${OUT_FILE}"
echo "Restore command: pg_restore --clean --if-exists --no-owner --no-acl --dbname=<DATABASE_URL> ${OUT_FILE}"
