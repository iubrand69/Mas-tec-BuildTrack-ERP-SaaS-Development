#!/usr/bin/env bash
set -euo pipefail

# Standard PostgreSQL restore script for migrating to Hostinger VPS or recovering backups
# Usage: DATABASE_URL="postgresql://..." ./scripts/restore-db.sh ./backups/buildtrack_erp_YYYYMMDD_HHMMSS.dump

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

BACKUP_FILE="${1:-}"
if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "ERROR: Provide a valid .dump file path as the first argument." >&2
  exit 1
fi

echo "WARNING: This will restore ${BACKUP_FILE} into the target DATABASE_URL."
read -r -p "Type RESTORE to continue: " CONFIRM
if [[ "$CONFIRM" != "RESTORE" ]]; then
  echo "Restore cancelled."
  exit 1
fi

pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" "$BACKUP_FILE"
echo "Restore completed from ${BACKUP_FILE}"
