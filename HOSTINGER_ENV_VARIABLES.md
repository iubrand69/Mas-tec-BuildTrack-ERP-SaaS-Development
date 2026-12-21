# BuildTrack ERP — Hostinger Environment Variables Reference

Every environment variable actually read by the BuildTrack ERP codebase (`apps/api`, `apps/web`, `apps/api/prisma/schema.prisma`).
**Important:** In Hostinger's Environment Variables UI, **do not leave empty rows** — omit optional variables unless you are setting a value.

---

## 1. Backend API App (`api.mastec.store`)

| Variable | Required | Purpose | Where to obtain | Example format |
|---|---|---|---|---|
| `DATABASE_URL` | **Yes** | PostgreSQL connection URI for Prisma | Supabase Session Pooler (`:5432`) or VPS PostgreSQL | `postgresql://user:pass@host:5432/postgres?schema=public&sslmode=require` |
| `NODE_ENV` | **Yes** | Enables production security & strict `JWT_SECRET` check | Set manually | `production` |
| `JWT_SECRET` | **Yes** | Signs/verifies JWT tokens (≥ 16 chars enforced in prod; 32+ recommended) | `openssl rand -hex 32` | `9f8e7d6c5b4a...` |
| `CORS_ORIGIN` | **Yes** | Comma-separated allowed frontend HTTPS origins | Your frontend domain(s) | `https://app.mastec.store,https://mastec.store` |
| `HOST` | Optional | Bind address (default `0.0.0.0`) | Set manually | `0.0.0.0` |
| `PORT` | Optional | Listen port (default `4000`, or injected by Hostinger) | Hostinger / manual | `4000` |
| `JWT_EXPIRES_IN` | Optional | JWT lifetime (default `12h`) | Set manually | `12h` |
| `ENABLE_SWAGGER` | Optional | Enables `/api/docs` in production when `'true'` | Set manually | `false` |
| `REDIS_URL` | Optional | BullMQ Redis URI (omit for PostgreSQL DB fallback) | Upstash / VPS Redis | `redis://default:pass@host:6379` |
| `STORAGE_DRIVER` | Optional | `'inline'` (default) or `'s3'` when S3 vars are set | Set manually | `s3` |
| `S3_ENDPOINT` | Optional | S3-compatible endpoint (R2, MinIO, Spaces, AWS S3) | Storage provider | `https://<account>.r2.cloudflarestorage.com` |
| `S3_ACCESS_KEY` | Optional | S3 access key ID | Storage provider | `AKIA...` |
| `S3_SECRET_KEY` | Optional | S3 secret access key | Storage provider | `secret...` |
| `S3_BUCKET` | Optional | S3 bucket name | Storage provider | `buildtrack-docs` |
| `S3_REGION` | Optional | S3 region (default `auto`) | Storage provider | `auto` |
| `S3_PUBLIC_URL` | Optional | Optional CDN/public base URL for stored objects | Storage provider | `https://cdn.mastec.store` |

---

## 2. Frontend Web App (`app.mastec.store` / `mastec.store`)

| Variable | Required | Purpose | Where to obtain | Example format |
|---|---|---|---|---|
| `NODE_ENV` | **Yes** | Runs Next.js in production mode | Set manually | `production` |
| `NEXT_PUBLIC_API_URL` | **Yes** | API base URL baked into Next.js client bundle at build time | Your API app domain + `/api/v1` | `https://api.mastec.store/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical base URL for `/sitemap.xml` | Your frontend URL | `https://app.mastec.store` |
| `API_INTERNAL_URL` | Optional | Server-side `/api/v1/*` rewrite target (same-domain proxy/VPS only) | Internal API origin | *(omit when API is on `api.mastec.store`)* |
| `NODE_OPTIONS` | Optional | Increase heap if `next build` hits OOM on 2 GB RAM | Set manually | `--max-old-space-size=1536` |
