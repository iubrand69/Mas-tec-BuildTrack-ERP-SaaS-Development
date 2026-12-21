# MasTec — Administrator, Deployment & Recovery Guide

## 1. Architecture Overview
MasTec is a multi-tenant Construction Management ERP SaaS built as a TypeScript monorepo:
- **Backend API (`apps/api`)**: NestJS 10, Prisma ORM, PostgreSQL 17, JWT + RBAC Guards, Swagger/OpenAPI (`/api/docs`), BullMQ/Redis with PostgreSQL-tracked job fallback.
- **Web Application (`apps/web`)**: Next.js 15 (App Router), React 19, Tailwind CSS.
- **Shared Domain Package (`packages/shared`)**: RBAC permissions matrix, GST calculation (`CGST`/`SGST` vs `IGST`), rounding helpers.

## 2. Production Deployment (Docker Compose)
1. Copy `.env.example` to `.env` and configure strong secrets (`JWT_SECRET`, `POSTGRES_PASSWORD`, `S3_SECRET_KEY`).
2. Build and start the entire stack:
   ```bash
   docker compose up -d --build
   ```
3. Run Prisma seed for SaaS plans and initial Super Admin:
   ```bash
   docker compose exec api npm run --workspace=@buildtrack/api prisma:seed
   ```
4. Access:
   - Web App: `http://localhost:3000`
   - API Base: `http://localhost:4000/api/v1`
   - OpenAPI Docs: `http://localhost:4000/api/docs`
   - MinIO Object Storage Console: `http://localhost:9001`

## 3. Local Development (Windows / Non-Docker PostgreSQL)
1. Start local PostgreSQL 17 cluster:
   ```bash
   npm run db:local
   ```
2. Apply migrations & seed:
   ```bash
   npm run prisma:migrate
   npm run prisma:seed
   ```
3. Start API & Web servers:
   ```bash
   npm run dev:api
   npm run dev:web
   ```

## 4. Seeded Credentials (Change Immediately in Production)
- **SaaS Super Admin**: `superadmin@buildtrack.erp` / `BuildTrack@2026`
- **Sample Clean Tenant Admin (`APEXCON`)**: `admin@apexbuilders.in` / `ApexAdmin@123`

## 5. Backup & Recovery Procedures

### Automated PostgreSQL Backup (`pg_dump`)
Run daily encrypted/compressed backups of the `buildtrack_erp` database:
```bash
pg_dump -h 127.0.0.1 -U postgres -F c -b -v -f "buildtrack_$(date +%Y%m%d_%H%M).dump" buildtrack_erp
```
When running inside Docker:
```bash
docker compose exec -T postgres pg_dump -U postgres -F c buildtrack_erp > buildtrack_backup.dump
```

### Point-in-Time / Full Restore (`pg_restore`)
```bash
pg_restore -h 127.0.0.1 -U postgres -d buildtrack_erp --clean --if-exists buildtrack_backup.dump
```

### Post-Restore Verification
1. Verify row counts on `JournalEntry`, `StockMovement`, and `AuditLog`.
2. Verify `/api/v1/accounting/trial-balance` returns `SUM(debit) === SUM(credit)`.
3. Verify `/api/v1/inventory/movements` matches `InventoryBalance`.
