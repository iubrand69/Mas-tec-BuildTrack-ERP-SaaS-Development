# BuildTrack ERP — Hostinger Production Deployment Guide

**Repository:** `Mas-tec-BuildTrack-ERP-SaaS-Development`  
**Branch:** `main`  
**Node.js Version:** `22.x`  
**Architecture:** npm workspaces monorepo (`packages/shared`, `apps/api` NestJS backend, `apps/web` Next.js 15 frontend)

---

## 1. Architecture & Hostinger Deployment Model

This repository is a **monorepo with two separate runtime applications** sharing `@buildtrack/shared`:

1. **Backend API (`@buildtrack/api`)**: NestJS + Prisma + PostgreSQL on port `4000` (or `PORT`).
2. **Frontend Web (`@buildtrack/web`)**: Next.js 15 (`next start`) on port `3000` (or `PORT`).

### Important Hostinger Product Compatibility
- **Hostinger Node.js Web Hosting (hPanel GitHub Integration)**: Each Node.js app runs **one** start command and binds **one** `PORT`. Therefore, on Hostinger Node.js Web Hosting you must deploy **two linked Node.js apps** from the same GitHub repo (`main` branch):
  - **App 1 (API)**: e.g. `api.yourdomain.com`
  - **App 2 (Web)**: e.g. `erp.yourdomain.com` (with `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`)
- **Hostinger VPS (Ubuntu + Docker Compose or PM2 + Nginx)**: Runs both `api` and `web` plus PostgreSQL on one VPS behind Nginx on a single domain (`https://erp.yourdomain.com`). See `docs/HOSTINGER_DEPLOYMENT.md` for VPS Docker/PM2 steps.

> **PostgreSQL Requirement**: Hostinger Shared/Node.js Web Hosting does **not** include PostgreSQL by default. You must provision PostgreSQL either on a **Hostinger VPS** or a managed PostgreSQL provider (**Neon**, **Supabase**, **Aiven**, or **AWS RDS**) and paste its connection string into `DATABASE_URL`.

---

## 2. Exact Hostinger Configuration (Two-App Node.js Setup)

### App 1: Backend API (`@buildtrack/api`)
- **Framework Preset:** Node.js / NestJS (or Custom)
- **Branch:** `main`
- **Node.js Version:** `22.x`
- **Root Directory:** `.` *(repository root — required for npm workspaces `@buildtrack/shared`)*
- **Build Command:**
  ```bash
  npm ci && npm run --workspace @buildtrack/shared build && npm run --workspace @buildtrack/api prisma:generate && npm run --workspace @buildtrack/api build
  ```
- **Output Directory:** `apps/api/dist`
- **Start Command:**
  ```bash
  npm run --workspace @buildtrack/api prisma:migrate:deploy && npm run --workspace @buildtrack/api start
  ```
- **Health Check Path:** `/health` (also available at `/api/v1/health`)

### App 2: Frontend Web (`@buildtrack/web`)
- **Framework Preset:** Next.js
- **Branch:** `main`
- **Node.js Version:** `22.x`
- **Root Directory:** `.` *(repository root — required for npm workspaces `@buildtrack/shared`)*
- **Build Command:**
  ```bash
  npm ci && npm run --workspace @buildtrack/shared build && npm run --workspace @buildtrack/web build
  ```
- **Output Directory:** `apps/web/.next`
- **Start Command:**
  ```bash
  npm run --workspace @buildtrack/web start
  ```
  *(Note: If Hostinger injects `PORT`, Next.js `next start` reads `PORT` automatically; remove `-p 3000` only if your Hostinger panel overrides `PORT` and rejects `-p 3000`, or run `npx next start --dir apps/web`.)*

---

## 3. Environment Variables Reference

Hostinger may show up to 18 environment variable slots or scan `.env.example`. **You do NOT need 18 variables.** Below is every environment variable actually read by the codebase:

| Variable | Required | Purpose | Where to obtain | Example format |
|---|---|---|---|---|
| `DATABASE_URL` | **Yes (API)** | PostgreSQL connection string used by Prisma | Managed PostgreSQL provider (Neon/Supabase/Aiven) or Hostinger VPS PostgreSQL | `postgresql://user:pass@host:5432/buildtrack_erp?schema=public&sslmode=require` |
| `NODE_ENV` | **Yes (API & Web)** | Enables production security & Next.js prod mode | Set manually | `production` |
| `JWT_SECRET` | **Yes (API)** | Signs and verifies auth JWT tokens (min 16 chars; 32+ recommended) | Generate via `openssl rand -hex 32` | `9f8e7d6c5b4a...` (64 hex chars) |
| `CORS_ORIGIN` | **Yes (API)** | Allowed frontend origin(s), comma-separated | Your frontend domain URL | `https://erp.yourdomain.com` |
| `NEXT_PUBLIC_API_URL` | **Yes (Web build)** | Public API base URL baked into Next.js browser bundle | Your API app domain + `/api/v1` | `https://api.yourdomain.com/api/v1` |
| `JWT_EXPIRES_IN` | Optional (API) | JWT token expiry duration (default `12h`) | Set manually | `12h` |
| `HOST` | Optional (API) | Bind interface (default `0.0.0.0`) | Set manually | `0.0.0.0` |
| `PORT` | Optional (API & Web) | HTTP listen port (default `4000` API / `3000` Web) | Injected by Hostinger or set manually | `4000` |
| `API_INTERNAL_URL` | Optional (Web) | Internal API origin for Next.js `/api/v1/*` rewrites (same-domain proxy only) | Internal API URL (e.g. `http://127.0.0.1:4000` or `http://api:4000`) | *(leave empty for subdomain API)* |
| `REDIS_URL` | Optional (API) | Redis URL for BullMQ queues; **not required** (falls back to PostgreSQL `BackgroundJobLog`) | Managed Redis (Upstash/Redis Cloud) or VPS Redis | `redis://default:pass@host:6379` |
| `ENABLE_SWAGGER` | Optional (API) | Exposes `/api/docs` in production when `'true'` (default disabled in prod) | Set manually | `false` |

### Variables NOT Needed by the Production Apps
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`: Only used by local dev (`scripts/local-postgres.mjs`) and Docker Compose (`docker-compose*.yml`) to build `DATABASE_URL`. You do **not** need to add them separately in Hostinger Node.js hosting if `DATABASE_URL` is set.
- `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`: Not currently used by the API or Web runtime (removed from `.env.example`).

---

## 4. Database Configuration (PostgreSQL + Prisma)

1. **Create Database & User**: Create a dedicated PostgreSQL 16/17 database (`buildtrack_erp`) and a least-privilege application user (never share superuser credentials across unrelated apps).
2. **SSL**: Managed PostgreSQL providers require SSL. Append `?schema=public&sslmode=require` to `DATABASE_URL`.
3. **Connection Pooling**: For managed providers (Neon/Supabase), use their pooled connection URL for `DATABASE_URL` (with `&pgbouncer=true` if using PgBouncer transaction pooling) and keep Prisma migrations on a direct connection if required by your provider.
4. **Migrations (Non-Destructive)**:
   - Production migrations run via:
     ```bash
     npm run --workspace @buildtrack/api prisma:migrate:deploy
     ```
   - **Never** run `prisma migrate reset` or `prisma db push --force-reset` in production.
5. **Initial Seed (First-Time Empty DB Only)**:
   ```bash
   npm run --workspace @buildtrack/api prisma:seed
   ```
6. **Backups**: Enable automated daily snapshots on your PostgreSQL provider or configure daily `pg_dump` backups on Hostinger VPS.

---

## 5. Redis Configuration

- **Is Redis required?** **No — Redis is optional.**
- Inspected `apps/api/src/common/queue/queue.service.ts`: when `REDIS_URL` is unset or empty, `QueueService` records every job in PostgreSQL (`BackgroundJobLog`) and executes the async fallback via `setImmediate` without errors.
- If you later want BullMQ backed by Redis, provision a Redis instance (e.g. Upstash or VPS Redis) and set `REDIS_URL=redis://...` (or `rediss://...` for TLS).

---

## 6. Production Security Checklist

- `NODE_ENV=production` enforces a strong `JWT_SECRET` (startup fails if missing, < 16 chars, or set to the dev fallback).
- `x-powered-by` header is disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin` are set on all API responses.
- `CORS_ORIGIN` must be set to your exact HTTPS frontend URL(s) in production (no wildcard `*` recommended).
- Swagger UI (`/api/docs`) is disabled by default in production unless `ENABLE_SWAGGER=true`.
- Passwords are hashed with `bcryptjs` and validated via `ValidationPipe({ whitelist: true, transform: true })`.
- JSON/form body size is capped at `15mb`.
- Never commit `.env` (protected by `.gitignore`).
