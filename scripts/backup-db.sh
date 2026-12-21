#!/usr/bin/env bash
set -euo pipefail

# Standard PostgreSQL backup script (portable across Supabase, Neon, RDS, and VPS PostgreSQL)
# Usage: DATABASE_URL="postgresql://..." ./scripts/backup-db.sh [output_dir]

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/buildtrack_erp_${TIMESTAMP}.dump"

echo "Creating compressed PostgreSQL backup at ${BACKUP_FILE}..."
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$BACKUP_FILE"
echo "Backup completed: ${BACKUP_FILE}"
