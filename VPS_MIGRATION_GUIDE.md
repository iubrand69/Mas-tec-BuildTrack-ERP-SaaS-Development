# BuildTrack ERP — Hostinger VPS Migration Guide

When your user base grows beyond initial testing on Hostinger Node.js Web App hosting, you can migrate **without rewriting any application code or losing customer data**.

---

## 1. When to Upgrade to Hostinger VPS
Upgrade to a **Hostinger KVM VPS (4–8 GB RAM, 2+ vCPU)** when:
- Concurrent active users exceed ~15–20,
- Frequent simultaneous PDF exports (`pdfkit`) cause CPU throttling on 1 core,
- You want local/private PostgreSQL, Redis/BullMQ workers, and MinIO on the same private network.

---

## 2. Step-by-Step Zero-Rewrite Migration

### Step 1 — Export Your Database From Supabase / External PostgreSQL
Run the portable backup script from a machine with PostgreSQL client tools (`pg_dump`):
```bash
DATABASE_URL="postgresql://user:pass@supabase-host:5432/postgres?sslmode=require" ./scripts/backup-db.sh ./backups
```

### Step 2 — Provision Hostinger VPS (Ubuntu 24.04 + Docker)
```bash
git clone https://github.com/iubrand69/Mas-tec-BuildTrack-ERP-SaaS-Development.git
cd Mas-tec-BuildTrack-ERP-SaaS-Development
cp .env.example .env
nano .env
```
Set your VPS `.env` values:
- `DATABASE_URL=postgresql://postgres:STRONG_PASSWORD@postgres:5432/buildtrack_erp?schema=public`
- `REDIS_URL=redis://redis:6379` *(enables BullMQ Redis queues automatically in `QueueService`)*
- `STORAGE_DRIVER=s3` + `S3_ENDPOINT=http://minio:9000` *(or keep your Cloudflare R2 / external S3 bucket unchanged)*
- `NEXT_PUBLIC_API_URL=/api/v1`
- `API_INTERNAL_URL=http://api:4000`
- `CORS_ORIGIN=https://app.mastec.store`

### Step 3 — Start Containers & Restore Data
```bash
docker compose -f docker-compose.prod.yml up -d postgres redis minio
DATABASE_URL="postgresql://postgres:STRONG_PASSWORD@127.0.0.1:5432/buildtrack_erp" ./scripts/restore-db.sh ./backups/buildtrack_erp_YYYYMMDD_HHMMSS.dump
docker compose -f docker-compose.prod.yml up -d --build
```

### Step 4 — Configure Nginx + SSL + Switch DNS
```bash
sudo cp deploy/nginx-buildtrack.conf.example /etc/nginx/sites-available/buildtrack
sudo nano /etc/nginx/sites-available/buildtrack   # Set server_name app.mastec.store;
sudo ln -s /etc/nginx/sites-available/buildtrack /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d app.mastec.store
```
Update your DNS `A` record to point to the VPS IP only after verifying `https://app.mastec.store/health` returns `200 OK`.
