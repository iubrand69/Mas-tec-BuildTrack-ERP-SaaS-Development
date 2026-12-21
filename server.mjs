import http from 'node:http';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_PORT = Number(process.env.PORT || 3000);
let apiPort = Number(process.env.INTERNAL_API_PORT || 4000);

function getFreePort() {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => resolve(4000 + Math.floor(Math.random() * 1000)));
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4000;
      srv.close(() => resolve(port));
    });
  });
}

const webDir = path.join(__dirname, 'apps', 'web');
const webRequire = createRequire(path.join(webDir, 'package.json'));
const apiRequire = createRequire(path.join(__dirname, 'apps', 'api', 'package.json'));
const next = webRequire('next');

const nextApp = next({
  dev: false,
  dir: webDir,
  hostname: '127.0.0.1',
  port: PUBLIC_PORT,
});
const handleNext = nextApp.getRequestHandler();

let apiChild = null;
let apiLastError = null;
let apiStderrTail = '';

function sanitizeLog(text) {
  return String(text || '').replace(/(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi, '$1***$3');
}

async function runMigrationsAndStartApi() {
  apiPort = process.env.INTERNAL_API_PORT
    ? Number(process.env.INTERNAL_API_PORT)
    : await getFreePort();
  process.env.API_INTERNAL_URL = `http://127.0.0.1:${apiPort}`;

  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl && !dbUrl.includes('db-host.example.com')) {
    console.log('[BuildTrack] Running Prisma production migrations...');
    const prismaCli = apiRequire.resolve('prisma/build/index.js');
    const res = spawnSync(
      process.execPath,
      [
        prismaCli,
        'migrate',
        'deploy',
        '--schema=apps/api/prisma/schema.prisma',
      ],
      { cwd: __dirname, stdio: 'inherit' },
    );
    if (res.status !== 0) {
      console.error(`[BuildTrack] prisma migrate deploy exited with code ${res.status}`);
    }
  } else {
    console.warn('[BuildTrack] Skipping prisma migrate deploy: DATABASE_URL is not configured.');
  }

  console.log(`[BuildTrack] Starting NestJS API on 127.0.0.1:${apiPort}...`);
  apiChild = spawn(process.execPath, ['apps/api/dist/src/main.js'], {
    cwd: __dirname,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(apiPort),
    },
  });

  apiChild.stdout?.on('data', (chunk) => {
    process.stdout.write(chunk);
  });

  apiChild.stderr?.on('data', (chunk) => {
    process.stderr.write(chunk);
    apiStderrTail = (apiStderrTail + sanitizeLog(chunk.toString('utf8'))).slice(-600);
  });

  apiChild.on('exit', (code, signal) => {
    const tail = apiStderrTail.trim();
    apiLastError = `API process exited (code=${code}, signal=${signal})${tail ? ` | ${tail}` : ''}`;
    console.error(`[BuildTrack] ${apiLastError}`);
  });
}

function proxyToApi(req, res) {
  const headers = { ...req.headers, host: `127.0.0.1:${apiPort}` };
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: apiPort,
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
        message: 'API service is starting or unavailable. Check DATABASE_URL and JWT_SECRET.',
        detail: apiLastError || err.code || 'BAD_GATEWAY',
      }),
    );
  });

  req.pipe(proxyReq, { end: true });
}

async function start() {
  await nextApp.prepare();
  console.log('[BuildTrack] Next.js production app prepared.');

  const server = http.createServer((req, res) => {
    const url = req.url || '/';
    if (url === '/health' || url.startsWith('/api/v1') || url.startsWith('/api/docs')) {
      return proxyToApi(req, res);
    }
    return handleNext(req, res);
  });

  server.listen(PUBLIC_PORT, '0.0.0.0', () => {
    console.log(`[BuildTrack] Unified server listening on http://0.0.0.0:${PUBLIC_PORT}`);
    setImmediate(runMigrationsAndStartApi);
  });

  function shutdown(signal) {
    console.log(`[BuildTrack] Received ${signal}, shutting down...`);
    server.close();
    if (apiChild && !apiChild.killed) {
      apiChild.kill(signal);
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
