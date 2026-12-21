# BuildTrack ERP — Low-Cost Production Deployment Guide (Hostinger Node.js Web Apps)

This guide explains how to launch **BuildTrack ERP** on your existing **Hostinger Premium Web Hosting** plan (20 GB disk, 2 GB RAM, 1 CPU core, 80 processes, Node.js 22.x) at minimal cost while keeping a zero-rewrite migration path to a VPS later.

---

## 1. Initial Low-Cost Architecture

- **Frontend (`app.mastec.store` or `mastec.store`):** Hostinger Node.js Web App (`@buildtrack/web`, Next.js 15)
- **Backend API (`api.mastec.store`):** Hostinger Node.js Web App (`@buildtrack/api`, NestJS 10)
- **PostgreSQL Database:** External free/low-cost managed PostgreSQL (e.g., **Supabase** free tier or **Neon**) via `DATABASE_URL`
- **Redis:** **Not required initially** (`QueueService` automatically uses PostgreSQL `BackgroundJobLog` + in-process async fallback when `REDIS_URL` is omitted)
- **Object Storage:** Inline PostgreSQL fallback by default, or optional S3-compatible bucket (Cloudflare R2 / Supabase Storage S3 / Backblaze B2) via `StorageService`

> **Domain Note:** Keep `mastec.store` untouched if you host a marketing site there, and deploy the ERP on `app.mastec.store` + `api.mastec.store` (or deploy the frontend directly on `mastec.store` + API on `api.mastec.store`). Do **not** modify DNS records until you are ready.

---

## 2. Step 1 — External PostgreSQL (Supabase) Setup

1. Create a new project in Supabase (PostgreSQL 15/16/17).
2. Open **Project Settings → Database → Connection String**.
3. Copy the **Session Pooler** connection string (port **`5432`**, NOT Transaction Pooler `:6543` because `prisma migrate deploy` requires advisory locks).
4. Append `?schema=public&sslmode=require` (or `&sslmode=require` if `?` is already present).
5. Keep your credentials strictly in Hostinger's Environment Variables panel — never commit `.env`.

---

## 3. Step 2 — Deploy Backend API (`api.mastec.store`)

Create a **Node.js Web App** in Hostinger linked to `Mas-tec-BuildTrack-ERP-SaaS-Development` (`main` branch, **Node.js 22.x**):

- **Root Directory:** `.`
- **Build Command:**
  ```bash
  npm install && npm run --workspace @buildtrack/shared build && npm run --workspace @buildtrack/api build
  ```
- **Start Command:**
  ```bash
  npm run --workspace @buildtrack/api prisma:migrate:deploy && npm run --workspace @buildtrack/api start
  ```
- **Health Check URL:** `https://api.mastec.store/health`
- **Required Env Vars:** See `HOSTINGER_ENV_VARIABLES.md`.

---

## 4. Step 3 — Deploy Frontend Web (`app.mastec.store`)

Create a second **Node.js Web App** in Hostinger linked to the same repository (`main` branch, **Node.js 22.x**):

- **Root Directory:** `.`
- **Build Command:**
  ```bash
  npm install && npm run --workspace @buildtrack/shared build && npm run --workspace @buildtrack/web build
  ```
- **Start Command:**
  ```bash
  npm run --workspace @buildtrack/web start
  ```
- **Required Env Vars:** `NODE_ENV=production`, `NEXT_PUBLIC_API_URL=https://api.mastec.store/api/v1`, `NEXT_PUBLIC_SITE_URL=https://app.mastec.store`.

---

## 5. Resource Optimization (2 GB RAM / 1 CPU / 80 Processes)

- **Why 2 separate apps:** `next build` peaks at ~600 MB–1.1 GB RAM. Keeping API and Web builds separate avoids out-of-memory errors during deployment.
- **If `next build` hits OOM:** Add `NODE_OPTIONS=--max-old-space-size=1536` to the Web app's environment variables.
- **Connection pool limit:** On Supabase free tier / 2 GB RAM, keep Prisma's pool conservative by appending `&connection_limit=5` to `DATABASE_URL` if needed.
- **Expected capacity:** Suitable for initial testing and ~5–15 concurrent ERP users. Heavy simultaneous PDF generation (`pdfkit`) or large base64 uploads (>2 MB per image) will saturate 1 CPU core quickly — that is your signal to upgrade to a Hostinger VPS.
