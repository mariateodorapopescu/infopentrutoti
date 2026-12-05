/**
 * Punctul de pornire: citește configurația, conectează baza de date, aplică migrațiile,
 * importă articolele noi din seed/ (fiecare o singură dată) și pornește serverul.
 * La oprire (Ctrl+C sau `docker stop`) închide conexiunile frumos („graceful shutdown”).
 */
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';
import { createApp } from './app.js';
import { connectPglite, connectPostgres } from './db/client.js';
import { initMarkdown } from './content/markdown.js';
import { seedContent } from './content/seed.js';
import { loadEnv } from './env.js';
import { createMailer } from './mail.js';

const env = loadEnv();

const database = env.DATABASE_URL ? connectPostgres(env.DATABASE_URL) : connectPglite(env.PGLITE_DIR);
if (database.kind === 'pglite') console.warn(`ℹ DATABASE_URL lipsește: folosesc PGlite (PostgreSQL în proces) în ${env.PGLITE_DIR}.`);
await database.migrate();
await initMarkdown();
await seedContent(database.db, env.UPLOAD_DIR);

const clientIp = (c: Context): string => {
  if (env.TRUST_PROXY) {
    // în spatele nginx: IP-ul real e în X-Real-IP (setat de nginx, nu de client)
    const real = c.req.header('x-real-ip');
    if (real) return real;
  }
  return getConnInfo(c).remote.address ?? 'necunoscut';
};

const { app, auth } = createApp({
  database,
  allowedOrigins: env.ALLOWED_ORIGINS,
  hashSalt: env.HASH_SALT,
  clientIp,
  siteUrl: env.SITE_URL,
  uploadDir: env.UPLOAD_DIR,
  secureCookies: env.secureCookies,
  mailer: createMailer({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    secure: env.SMTP_SECURE,
    from: env.MAIL_FROM,
  }),
});

if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) await auth.ensureAdmin(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
else console.warn('ℹ ADMIN_EMAIL / ADMIN_PASSWORD nu sunt setate: niciun cont de administrator creat automat.');

await auth.purgeExpired();
const purge = setInterval(() => void auth.purgeExpired().catch(() => {}), 3_600_000);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`API pornit pe http://localhost:${info.port} (${database.kind})`);
});

async function shutdown(signal: string) {
  console.log(`${signal} primit, opresc serverul...`);
  clearInterval(purge);
  server.close();
  await database.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
