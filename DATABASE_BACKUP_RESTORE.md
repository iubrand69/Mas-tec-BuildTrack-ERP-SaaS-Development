# BuildTrack ERP — Database Backup & Restore Guide

BuildTrack ERP uses standard PostgreSQL via Prisma (`apps/api/prisma/schema.prisma`) with `company_id` multi-tenant isolation and versioned migrations in `apps/api/prisma/migrations/`.

---

## 1. Rules for Safe Production Operations
- **Never** run `prisma migrate reset` or `prisma db push --force-reset` against production.
- **Always** apply schema updates with:
  ```bash
  npm run --workspace @buildtrack/api prisma:migrate:deploy
  ```
- Take a backup **before** running any schema migration on a live database.

---

## 2. Creating a Portable Backup (`pg_dump`)
Using [`scripts/backup-db.sh`](scripts/backup-db.sh):
```bash
DATABASE_URL="postgresql://user:pass@host:5432/dbname?sslmode=require" ./scripts/backup-db.sh ./backups
```
Or directly:
```bash
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="buildtrack_backup.dump"
```

---

## 3. Restoring a Backup (`pg_restore`)
Using [`scripts/restore-db.sh`](scripts/restore-db.sh):
```bash
DATABASE_URL="postgresql://user:pass@target-host:5432/target_db" ./scripts/restore-db.sh ./backups/buildtrack_erp_YYYYMMDD_HHMMSS.dump
```
After restoring onto a new server, verify migrations are in sync:
```bash
npx prisma migrate status --schema=apps/api/prisma/schema.prisma
```
