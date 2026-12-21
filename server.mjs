import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_PORT = Number(process.env.PORT || 3000);
const PUBLIC_HOST = process.env.HOST || '0.0.0.0';

const webDir = path.join(__dirname, 'apps', 'web');
const webRequire = createRequire(path.join(webDir, 'package.json'));
const apiRequire = createRequire(path.join(__dirname, 'apps', 'api', 'package.json'));
const next = webRequire('next');

const nextApp = next({
  dev: false,
  dir: webDir,
  hostname: PUBLIC_HOST,
  port: PUBLIC_PORT,
});
const handleNext = nextApp.getRequestHandler();

let apiHandler = null;
let nestApp = null;
let apiStartupError = null;

function sanitizeLog(text) {
  return String(text || '').replace(/(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi, '$1***$3');
}

async function initApiInProcess() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl && !dbUrl.includes('db-host.example.com')) {
    console.log('[BuildTrack] Running Prisma production migrations...');
    const prismaCli = apiRequire.resolve('prisma/build/index.js');
    const res = spawnSync(
      process.execPath,
      [prismaCli, 'migrate', 'deploy', '--schema=apps/api/prisma/schema.prisma'],
      { cwd: __dirname, encoding: 'utf8' },
    );
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
    const combined = sanitizeLog(`${res.stdout || ''}\n${res.stderr || ''}`.trim());
    if (res.status !== 0) {
      console.error(`[BuildTrack] prisma migrate deploy exited with code ${res.status}`);
      process.env.BUILDTRACK_MIGRATION_STATUS = `failed (code=${res.status}): ${combined.slice(-500)}`;
    } else {
      process.env.BUILDTRACK_MIGRATION_STATUS = `ok: ${combined.slice(-300)}`;
    }
  } else {
    console.warn('[BuildTrack] Skipping prisma migrate deploy: DATABASE_URL is not configured.');
  }

  try {
    const apiMain = apiRequire(path.join(__dirname, 'apps', 'api', 'dist', 'src', 'main.js'));
    nestApp = await apiMain.createConfiguredNestApp();
    await nestApp.init();
    apiHandler = nestApp.getHttpAdapter().getInstance();
    apiStartupError = null;
    console.log(`[BuildTrack] NestJS API initialized in-process on ${PUBLIC_HOST}:${PUBLIC_PORT} (/api/v1 & /health)`);
  } catch (err) {
    apiStartupError = sanitizeLog(err?.stack || err?.message || String(err));
    console.error('[BuildTrack] NestJS API initialization failed:', apiStartupError);
  }
}

async function start() {
  await nextApp.prepare();
  console.log('[BuildTrack] Next.js production app prepared.');

  await initApiInProcess();

  const server = http.createServer((req, res) => {
    const url = req.url || '/';
    if (url === '/health' || url.startsWith('/api/v1') || url.startsWith('/api/docs')) {
      if (apiHandler) {
        return apiHandler(req, res);
      }
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          statusCode: 503,
          message: 'API service failed to initialize. Check DATABASE_URL and JWT_SECRET.',
          detail: apiStartupError ? apiStartupError.slice(0, 600) : 'INITIALIZING',
        }),
      );
    }
    return handleNext(req, res);
  });

  server.listen(PUBLIC_PORT, PUBLIC_HOST, () => {
    console.log(`[BuildTrack] Single unified server listening on http://${PUBLIC_HOST}:${PUBLIC_PORT}`);
  });

  async function shutdown(signal) {
    console.log(`[BuildTrack] Received ${signal}, shutting down...`);
    server.close();
    if (nestApp) {
      await nestApp.close().catch(() => {});
    }
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[BuildTrack] Fatal startup error:', err);
  process.exit(1);
});
