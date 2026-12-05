/**
 * Pregătește aplicația reală pentru teste, pe un PostgreSQL adevărat rulat în proces (PGlite).
 * Baza de date „șablon” (migrații + articolele din seed/) se construiește o singură dată per fișier
 * de test; fiecare test primește o CLONĂ a ei (~0,2 s), deci testele nu se influențează între ele.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import type { AddressInfo } from 'node:net';
import { createApp, SESSION_COOKIE, type AppOptions } from '../src/app.js';
import { initMarkdown } from '../src/content/markdown.js';
import { seedContent } from '../src/content/seed.js';
import { connectPglite } from '../src/db/client.js';
import type { Mail } from '../src/mail.js';

export const ORIGIN = 'https://site.test';
const uploadDir = mkdtempSync(join(tmpdir(), 'ipt-uploads-'));
let template: Promise<PGlite> | null = null;

function getTemplate() {
  template ??= (async () => {
    const database = connectPglite();
    await database.migrate();
    await initMarkdown();
    await seedContent(database.db, uploadDir, () => {});
    return database.pg;
  })();
  return template;
}

type Opts = { ip?: string; cookie?: string; origin?: string | null };

export async function makeApp(limits?: AppOptions['limits']) {
  const pg = (await (await getTemplate()).clone()) as PGlite;
  const database = connectPglite(undefined, pg);
  const mails: Mail[] = [];
  const { app, auth } = createApp({
    database,
    allowedOrigins: [ORIGIN],
    hashSalt: 'sare-de-test-suficient-de-lunga',
    clientIp: (req) => req.get('x-test-ip') ?? '1.1.1.1',
    siteUrl: 'https://site.test',
    uploadDir,
    secureCookies: true,
    mailer: async (m) => void mails.push(m),
    // parametri scrypt mici: testele rulează repede (în producție: N = 2^17)
    scrypt: { N: 1024, r: 8, p: 1 },
    limits,
  });

  // Pornim aplicația Express pe un port liber ales de sistem (0) și îi trimitem cereri HTTP reale cu fetch.
  // unref(): serverul nu ține procesul de test în viață după ce testele s-au terminat.
  const server = app.listen(0);
  server.unref();
  await new Promise<void>((r) => server.once('listening', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, init: RequestInit = {}) => fetch(base + path, { redirect: 'manual', ...init });

  const headers = (o: Opts = {}, json = true) => {
    const h: Record<string, string> = { 'x-test-ip': o.ip ?? '1.1.1.1' };
    if (json) h['content-type'] = 'application/json';
    if (o.cookie) h.cookie = o.cookie;
    if (o.origin !== null) h.origin = o.origin ?? ORIGIN;
    return h;
  };
  const send = (method: string, path: string, body?: unknown, o?: Opts) =>
    request(path, {
      method,
      headers: headers(o),
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
  const post = (path: string, body: unknown = {}, o: Opts | string = {}) => send('POST', path, body, typeof o === 'string' ? { ip: o } : o);
  const put = (path: string, body: unknown, o?: Opts) => send('PUT', path, body, o);
  const del = (path: string, body?: unknown, o?: Opts) => send('DELETE', path, body, o);
  const get = (path: string, o: Opts | string = {}) => request(path, { headers: headers(typeof o === 'string' ? { ip: o } : o, false) });
  const upload = (file: File, o?: Opts) => {
    const form = new FormData();
    form.append('file', file);
    return request('/api/admin/uploads', { method: 'POST', headers: headers(o, false), body: form });
  };

  /** creează un cont și întoarce cookie-ul de sesiune */
  async function signUp(email = 'ana@example.com', password = 'o-parola-lunga-123', name = 'Ana') {
    const res = await post('/api/auth/register', { name, email, password });
    return { res, cookie: sessionCookie(res) };
  }
  async function adminCookie() {
    await auth.register({ name: 'Admin', email: 'admin@site.test', password: 'parola-de-admin-123' }, 'admin');
    const res = await post('/api/auth/login', { email: 'admin@site.test', password: 'parola-de-admin-123' });
    return sessionCookie(res);
  }

  return { app, request, auth, database, db: database.db, mails, post, put, del, get, upload, signUp, adminCookie };
}

export function sessionCookie(res: Response) {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return raw ? raw.split(';')[0]! : '';
}
