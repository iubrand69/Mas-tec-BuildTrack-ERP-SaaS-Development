import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const dataDir = path.resolve(process.cwd(), '.pgdata');
const isInitialized = fs.existsSync(path.join(dataDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  port: Number(process.env.POSTGRES_PORT || 5432),
  persistent: true,
});

async function main() {
  if (!isInitialized) {
    console.log('[local-postgres] Initializing PostgreSQL 17 cluster in', dataDir);
    await pg.initialise();
  }
  await pg.start();
  const dbName = process.env.POSTGRES_DB || 'buildtrack_erp';
  try {
    await pg.createDatabase(dbName);
    console.log(`[local-postgres] Created database "${dbName}"`);
  } catch (err) {
    // Database likely already exists on restart
    if (!String(err?.message || '').includes('already exists')) {
      console.log(`[local-postgres] Database "${dbName}" ready.`);
    }
  }
  console.log('[local-postgres] PostgreSQL 17 listening on 127.0.0.1:5432');

  const shutdown = async () => {
    console.log('\n[local-postgres] Stopping PostgreSQL...');
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[local-postgres] Failed:', err);
  process.exit(1);
});
