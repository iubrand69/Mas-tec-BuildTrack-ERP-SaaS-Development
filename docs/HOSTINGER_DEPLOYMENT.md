# BuildTrack ERP — Hostinger Deployment Guide

This repository is configured so it can be deployed flexibly on a **Hostinger VPS** (Ubuntu/Debian) using either **Docker Compose** (recommended) or **Node.js + PM2 + PostgreSQL**, behind an **Nginx** reverse proxy with free Let's Encrypt SSL.

> Note: BuildTrack ERP uses a Next.js frontend + NestJS backend + PostgreSQL database, so it requires a **Hostinger VPS** (KVM plan) or Node/Docker hosting rather than basic static shared hosting.

---

## Option A: Deploy with Docker Compose (Recommended)

### 1. SSH into your Hostinger VPS and clone the repository
```bash
git clone https://github.com/iubrand69/Mas-tec-BuildTrack-ERP-SaaS-Development.git
cd Mas-tec-BuildTrack-ERP-SaaS-Development
```

### 2. Create `.env` from `.env.example`
```bash
cp .env.example .env
nano .env
```

Set production values in `.env`:
```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=YourStrongDbPassword123!
POSTGRES_DB=buildtrack_erp
JWT_SECRET=YourLongRandomJwtSecretKeyAtLeast32Chars
CORS_ORIGIN=https://erp.yourdomain.com
NEXT_PUBLIC_API_URL=/api/v1
API_INTERNAL_URL=http://api:4000
WEB_PORT=3000
API_PORT=4000
```

### 3. Build and start all services
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
The API container automatically runs `prisma migrate deploy` on startup.

### 4. Seed initial data (first-time setup only)
```bash
docker compose -f docker-compose.prod.yml exec api npm run --workspace=@buildtrack/api prisma:seed
```

### 5. Configure Nginx + SSL
```bash
sudo cp deploy/nginx-buildtrack.conf.example /etc/nginx/sites-available/buildtrack
sudo nano /etc/nginx/sites-available/buildtrack   # Replace erp.yourdomain.com
sudo ln -s /etc/nginx/sites-available/buildtrack /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d erp.yourdomain.com
```

---

## Option B: Deploy with Node.js + PM2 + PostgreSQL (No Docker)

### 1. Install Node.js 22, PostgreSQL 17, and PM2 on Hostinger VPS
```bash
npm install -g pm2
```

### 2. Clone and configure `.env`
```bash
git clone https://github.com/iubrand69/Mas-tec-BuildTrack-ERP-SaaS-Development.git
cd Mas-tec-BuildTrack-ERP-SaaS-Development
cp .env.example .env
nano .env
```
Set:
```env
DATABASE_URL=postgresql://postgres:YourStrongDbPassword123!@127.0.0.1:5432/buildtrack_erp?schema=public
JWT_SECRET=YourLongRandomJwtSecretKeyAtLeast32Chars
HOST=0.0.0.0
PORT=4000
CORS_ORIGIN=https://erp.yourdomain.com
NEXT_PUBLIC_API_URL=/api/v1
API_INTERNAL_URL=http://127.0.0.1:4000
```

### 3. Install dependencies, migrate database, and build
```bash
npm install
npm run --workspace=@buildtrack/api prisma:generate
npm run --workspace=@buildtrack/api prisma:migrate:deploy
npm run --workspace=@buildtrack/api prisma:seed
npm run build
```

### 4. Start with PM2 and save startup script
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

### 5. Configure Nginx + SSL
Use `deploy/nginx-buildtrack.conf.example` as shown in Option A step 5.

---

## Environment Variable Reference

| Variable | Purpose | Same-Domain Proxy Example | Subdomain API Example |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Browser API base URL (baked at Next.js build time) | `/api/v1` | `https://api.yourdomain.com/api/v1` |
| `API_INTERNAL_URL` | Next.js server rewrite target for `/api/v1/*` | `http://api:4000` (Docker) or `http://127.0.0.1:4000` (PM2) | *(leave empty)* |
| `CORS_ORIGIN` | Allowed frontend origins (comma-separated or `*`) | `https://erp.yourdomain.com` | `https://erp.yourdomain.com` |
| `HOST` | API bind address | `0.0.0.0` | `0.0.0.0` |
| `PORT` | API listen port | `4000` | `4000` |
