import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_PORT = Number(process.env.PORT || 3000);
const API_PORT = Number(process.env.INTERNAL_API_PORT || 4000);
const WEB_PORT = Number(process.env.INTERNAL_WEB_PORT || 3001);

function runMigrationsIfConfigured() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl || dbUrl.includes('db-host.example.com')) {
    console.warn('[BuildTrack] Skipping prisma migrate deploy: DATABASE_URL is not configured.');
    return;
  }
  console.log('[BuildTrack] Running Prisma production migrations...');
  const res = spawnSync(
    'npx',
    ['prisma', 'migrate', 'deploy', '--schema=apps/api/prisma/schema.prisma'],
    { cwd: __dirname, stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (res.status !== 0) {
    console.error(`[BuildTrack] prisma migrate deploy exited with code ${res.status}`);
  }
}

runMigrationsIfConfigured();

const apiChild = spawn(process.execPath, ['apps/api/dist/src/main.js'], {
  cwd: __dirname,
  stdio: 'inherit',
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(API_PORT),
  },
});

const nextBin = path.join(__dirname, 'node_modules', 'next', 'dist', 'bin', 'next');
const webChild = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(WEB_PORT)], {
  cwd: path.join(__dirname, 'apps', 'web'),
  stdio: 'inherit',
  env: {
    ...process.env,
    API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
  },
});

function proxyRequest(req, res, targetPort) {
  const headers = { ...req.headers, host: `127.0.0.1:${targetPort}` };
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: targetPort,
      path: req.url,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    },
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        statusCode: 502,
        message: 'Upstream service is starting or unavailable',
        detail: err.code || 'BAD_GATEWAY',
      }),
    );
  });

  req.pipe(proxyReq, { end: true });
}

const server = http.createServer((req, res) => {
  const url = req.url || '/';
  if (url === '/health' || url.startsWith('/api/v1') || url.startsWith('/api/docs')) {
    return proxyRequest(req, res, API_PORT);
  }
  return proxyRequest(req, res, WEB_PORT);
});

server.listen(PUBLIC_PORT, '0.0.0.0', () => {
  console.log(`[BuildTrack] Unified server listening on http://0.0.0.0:${PUBLIC_PORT}`);
  console.log(`[BuildTrack] Routing /api/* & /health -> 127.0.0.1:${API_PORT}, /* -> 127.0.0.1:${WEB_PORT}`);
});

function shutdown(signal) {
  console.log(`[BuildTrack] Received ${signal}, shutting down...`);
  server.close();
  apiChild.kill(signal);
  webChild.kill(signal);
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
