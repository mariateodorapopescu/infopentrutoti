/**
 * Punctul de pornire: citește configurația, alege stocarea, aplică migrațiile și pornește serverul.
 * La oprire (Ctrl+C sau `docker stop`) închide conexiunile frumos („graceful shutdown”),
 * ca cererile în curs să se termine și baza de date să nu rămână cu conexiuni agățate.
 */
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';
import { createApp } from './app.js';
import { loadEnv } from './env.js';
import { runMigrations } from './migrate.js';
import { createMemoryStore } from './store/memory.js';
import { createPostgresStore } from './store/postgres.js';
import type { Store } from './store/types.js';

const env = loadEnv();

let store: Store;
if (env.DATABASE_URL) {
  await runMigrations(env.DATABASE_URL);
  store = createPostgresStore(env.DATABASE_URL);
} else {
  console.warn('⚠ DATABASE_URL lipsește: folosesc stocare în memorie (datele se pierd la repornire).');
  store = createMemoryStore();
}

const clientIp = (c: Context): string => {
  if (env.TRUST_PROXY) {
    // primul IP din X-Forwarded-For e clientul real; restul sunt proxy-urile prin care a trecut
    const fwd = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    if (fwd) return fwd;
  }
  return getConnInfo(c).remote.address ?? 'necunoscut';
};

const app = createApp({ store, allowedOrigins: env.ALLOWED_ORIGINS, hashSalt: env.HASH_SALT, clientIp });

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`API pornit pe http://localhost:${info.port} (${env.DATABASE_URL ? 'PostgreSQL' : 'memorie'})`);
});

async function shutdown(signal: string) {
  console.log(`${signal} primit, opresc serverul...`);
  server.close();
  await store.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
