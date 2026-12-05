/**
 * Aplicația HTTP (framework-ul Hono). Aici se leagă totul:
 * middleware-uri de securitate → autentificare → validarea datelor → baza de date.
 *
 * `createApp` primește dependențele ca parametri (baza de date, trimiterea e-mailurilor,
 * funcția care află IP-ul...). Asta se numește „dependency injection” și e motivul pentru care
 * testele pot rula aplicația reală fără server, fără Docker și fără SMTP.
 *
 * Harta rutelor:
 *   publice     GET  /api/articles, /api/articles/:slug, /api/search, /api/polls/:id ...
 *               POST /api/articles/:slug/view|feedback, /api/polls/:id/vote, /api/contact
 *   conturi     POST /api/auth/register|login|logout|forgot|reset   GET /api/auth/me
 *               POST /api/account/password   DELETE /api/account
 *   admin       /api/admin/... (doar pentru rolul „admin”)
 *   fișiere     GET  /uploads/:nume
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import { createAuth, SESSION_DAYS, type PublicUser } from './auth/service.js';
import type { ScryptParams } from './auth/crypto.js';
import {
  articleInput, articleUpdate, CATEGORIES, createArticle, deleteArticle, findPoll, getArticle, getPublicArticle,
  isPublished, listArticles, searchArticles, setStatus, updateArticle,
} from './content/articles.js';
import { renderMarkdown } from './content/markdown.js';
import type { Database } from './db/client.js';
import { resetPasswordMail, type Mailer } from './mail.js';
import { rateLimit } from './rate-limit.js';
import { createStats } from './stats.js';
import { createUploads, MAX_UPLOAD, SAFE_NAME } from './uploads.js';
import { listUsers, setRole } from './users.js';
import { visitorHash } from './visitor.js';

export interface AppOptions {
  database: Database;
  allowedOrigins: string[];
  hashSalt: string;
  /** Află IP-ul clientului (diferit în Node, în teste sau în spatele unui proxy). */
  clientIp: (c: Context) => string;
  /** Adresa publică a site-ului, folosită în linkul din e-mailul de resetare. */
  siteUrl: string;
  uploadDir: string;
  mailer: Mailer;
  /** Cookie „Secure” (doar HTTPS). Activ în producție. */
  secureCookies: boolean;
  /** Testele folosesc parametri scrypt mici, ca să ruleze repede. */
  scrypt?: ScryptParams;
  /** Limite configurabile, ca testele să le poată micșora. */
  limits?: { writesPerMinute?: number; contactPerHour?: number; authPer15Min?: number; forgotPerHour?: number };
}

type Env = { Variables: { user: PublicUser | null; sessionToken: string | undefined; requestId: string } };

export const SESSION_COOKIE = 'ipt_sesiune';

// ——— validare ———
const email = z.email('Adresa de e-mail nu pare validă').max(254);
// parolă: lungimea contează mai mult decât „caracterele speciale” (recomandarea NIST SP 800-63B)
const password = z.string().min(10, 'Parola trebuie să aibă cel puțin 10 caractere').max(128, 'Parola e prea lungă (maximum 128 de caractere)');
const feedbackBody = z.object({ helpful: z.boolean() });
const voteBody = z.object({ option: z.string().min(1).max(80) });
const contactBody = z.object({
  name: z.string().trim().min(2, 'Numele e prea scurt').max(100),
  email,
  message: z.string().trim().min(10, 'Mesajul e prea scurt').max(5000),
  // „honeypot”: câmp invizibil pentru oameni; roboții îl completează și se dau singuri de gol
  website: z.string().max(200).optional(),
});
const registerBody = z.object({ name: z.string().trim().min(2, 'Numele e prea scurt').max(100), email, password });
const loginBody = z.object({ email: z.string().max(254), password: z.string().max(128) });
const forgotBody = z.object({ email });
const resetBody = z.object({ token: z.string().min(20).max(100), password });
const changePasswordBody = z.object({ current: z.string().max(128), next: password });
const deleteAccountBody = z.object({ password: z.string().max(128) });
const roleBody = z.object({ role: z.enum(['user', 'admin']) });
const previewBody = z.object({ bodyMd: z.string().max(200_000) });

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp(opts: AppOptions) {
  const { database, hashSalt, clientIp } = opts;
  const { db } = database;
  const auth = createAuth(db, opts.scrypt);
  const stats = createStats(db);
  const files = createUploads(db, opts.uploadDir);
  const L = {
    writes: opts.limits?.writesPerMinute ?? 60,
    contact: opts.limits?.contactPerHour ?? 5,
    auth: opts.limits?.authPer15Min ?? 10,
    forgot: opts.limits?.forgotPerHour ?? 5,
  };

  const app = new Hono<Env>();
  const visitorOf = (c: Context) => visitorHash(hashSalt, clientIp(c), c.req.header('user-agent') ?? '');

  // ——— middleware-uri globale ———
  app.use('*', requestId());
  app.use('*', secureHeaders()); // X-Content-Type-Options, X-Frame-Options, HSTS etc.
  app.use(
    '/api/*',
    cors({
      origin: (origin) => (opts.allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowHeaders: ['content-type'],
      credentials: true,
      maxAge: 86400,
    }),
  );

  // Protecție CSRF: o cerere care modifică ceva și vine de pe ALT site e refuzată.
  // Browserele trimit mereu antetul Origin la POST/PUT/DELETE; îl comparăm cu lista albă.
  // (În plus, cookie-ul de sesiune e SameSite=Lax, deci nici nu pleacă spre noi de pe alt site.)
  app.use('/api/*', async (c, next) => {
    if (UNSAFE.has(c.req.method)) {
      const origin = c.req.header('origin');
      const site = c.req.header('sec-fetch-site');
      if ((origin && !opts.allowedOrigins.includes(origin)) || site === 'cross-site') {
        return c.json({ error: 'Cerere refuzată (altă origine).' }, 403);
      }
    }
    await next();
  });

  // dimensiunea maximă a cererilor: mică peste tot, mai mare doar unde e nevoie
  const limit = (maxSize: number): MiddlewareHandler =>
    bodyLimit({ maxSize, onError: (c) => c.json({ error: 'Cererea e prea mare.' }, 413) });
  app.use('/api/*', async (c, next) => {
    const p = c.req.path;
    const max = p === '/api/admin/uploads' ? MAX_UPLOAD + 64 * 1024 : p.startsWith('/api/admin/') ? 512 * 1024 : 16 * 1024;
    return limit(max)(c, next);
  });

  // cine face cererea? (null = vizitator neconectat)
  app.use('/api/*', async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    c.set('sessionToken', token);
    c.set('user', await auth.userFromToken(token));
    await next();
  });

  // răspunsurile care depind de cont nu au voie să ajungă în vreun cache intermediar
  app.use('/api/auth/*', noStore);
  app.use('/api/account*', noStore);
  app.use('/api/admin/*', noStore);

  const writeLimit = rateLimit({ windowMs: 60_000, max: L.writes, key: clientIp });
  const contactLimit = rateLimit({ windowMs: 3_600_000, max: L.contact, key: clientIp });
  const authLimit = rateLimit({ windowMs: 15 * 60_000, max: L.auth, key: clientIp });
  const forgotLimit = rateLimit({ windowMs: 3_600_000, max: L.forgot, key: clientIp });

  const requireUser: MiddlewareHandler<Env> = async (c, next) => {
    if (!c.get('user')) throw new HTTPException(401, { message: 'Trebuie să te conectezi.' });
    await next();
  };
  const requireAdmin: MiddlewareHandler<Env> = async (c, next) => {
    const user = c.get('user');
    if (!user) throw new HTTPException(401, { message: 'Trebuie să te conectezi.' });
    if (user.role !== 'admin') throw new HTTPException(403, { message: 'Doar administratorii au acces aici.' });
    await next();
  };

  const setSession = (c: Context, token: string, expires: Date) =>
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: opts.secureCookies,
      sameSite: 'Lax',
      path: '/',
      expires,
      maxAge: SESSION_DAYS * 86_400,
    });
  const clearSession = (c: Context) => deleteCookie(c, SESSION_COOKIE, { path: '/', secure: opts.secureCookies });

  const requirePublished = async (c: Context) => {
    const slug = c.req.param('slug') ?? '';
    if (slug.length > 80 || !(await isPublished(db, slug))) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return slug;
  };
  const idParam = (c: Context) => {
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id) || id <= 0) throw new HTTPException(400, { message: 'Id invalid.' });
    return id;
  };

  // ——— sănătate ———
  app.get('/health', async (c) => {
    const ok = await database.ping();
    return c.json({ status: ok ? 'ok' : 'degraded', db: ok }, ok ? 200 : 503);
  });

  // ——— articole (public) ———
  app.get('/api/articles', async (c) => {
    const category = c.req.query('category');
    if (category && !(CATEGORIES as readonly string[]).includes(category)) throw new HTTPException(400, { message: 'Categorie inexistentă.' });
    c.header('Cache-Control', 'public, max-age=30');
    return c.json({ items: await listArticles(db, { category }) });
  });

  app.get('/api/articles/popular', async (c) => {
    const n = Math.min(Math.max(Number(c.req.query('limit')) || 5, 1), 20);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ items: await stats.popular(n) });
  });

  app.get('/api/articles/:slug', async (c) => {
    const a = await getPublicArticle(db, c.req.param('slug'));
    if (!a) throw new HTTPException(404, { message: 'Articol inexistent.' });
    c.header('Cache-Control', 'public, max-age=30');
    return c.json(a);
  });

  app.get('/api/articles/:slug/stats', async (c) => c.json(await stats.stats(await requirePublished(c))));
  app.post('/api/articles/:slug/view', writeLimit, async (c) => c.json(await stats.addView(await requirePublished(c))));
  app.post('/api/articles/:slug/feedback', writeLimit, async (c) => {
    const slug = await requirePublished(c);
    const { helpful } = await body(c, feedbackBody);
    const { accepted, stats: s } = await stats.addFeedback(slug, visitorOf(c), helpful);
    return c.json({ ...s, accepted }, accepted ? 201 : 200);
  });

  app.get('/api/search', async (c) => {
    const q = (c.req.query('q') ?? '').slice(0, 100);
    return c.json({ items: await searchArticles(db, q) });
  });

  // ——— sondaje ———
  const requirePoll = async (c: Context) => {
    const cfg = await findPoll(db, c.req.param('id') ?? '');
    if (!cfg) throw new HTTPException(404, { message: 'Sondaj inexistent.' });
    return cfg;
  };
  app.get('/api/polls/:id', async (c) => {
    const cfg = await requirePoll(c);
    return c.json(await stats.poll(cfg.id, cfg.options.map((o) => o.id), visitorOf(c)));
  });
  app.post('/api/polls/:id/vote', writeLimit, async (c) => {
    const cfg = await requirePoll(c);
    const { option } = await body(c, voteBody);
    if (!cfg.options.some((o) => o.id === option)) throw new HTTPException(400, { message: 'Opțiune inexistentă.' });
    const { accepted, result } = await stats.vote(cfg, option, visitorOf(c));
    return c.json({ ...result, accepted }, accepted ? 201 : 200);
  });

  // ——— contact ———
  app.post('/api/contact', contactLimit, async (c) => {
    const data = await body(c, contactBody);
    // robotul primește „succes”, ca să nu afle că a fost prins
    if (data.website) return c.json({ ok: true }, 202);
    await stats.saveContact({ name: data.name, email: data.email, message: data.message, visitor: visitorOf(c) });
    return c.json({ ok: true }, 201);
  });

  // ——— conturi ———
  app.post('/api/auth/register', authLimit, async (c) => {
    const data = await body(c, registerBody);
    const user = await auth.register(data);
    if (!user) throw new HTTPException(409, { message: 'Există deja un cont cu această adresă. Te poți conecta sau îți poți reseta parola.' });
    const { token, expiresAt } = await auth.startSession(user.id);
    setSession(c, token, expiresAt);
    return c.json({ user }, 201);
  });

  app.post('/api/auth/login', authLimit, async (c) => {
    const { email: e, password: p } = await body(c, loginBody);
    const result = await auth.login(e, p);
    // același mesaj pentru „nu există contul” și „parolă greșită”: nu dezvăluim ce adrese au cont
    if (!result) throw new HTTPException(401, { message: 'E-mailul sau parola nu sunt corecte.' });
    setSession(c, result.token, result.expiresAt);
    return c.json({ user: result.user });
  });

  app.post('/api/auth/logout', async (c) => {
    await auth.logout(c.get('sessionToken'));
    clearSession(c);
    return c.json({ ok: true });
  });

  app.get('/api/auth/me', (c) => {
    const user = c.get('user');
    return user ? c.json({ user }) : c.json({ user: null }, 401);
  });

  app.post('/api/auth/forgot', forgotLimit, async (c) => {
    const { email: e } = await body(c, forgotBody);
    const reset = await auth.createReset(e);
    if (reset) {
      const link = `${opts.siteUrl.replace(/\/$/, '')}/cont/resetare-parola?token=${encodeURIComponent(reset.token)}`;
      try {
        await opts.mailer(resetPasswordMail(reset.user.email, reset.user.name, link));
      } catch (err) {
        console.error(JSON.stringify({ level: 'error', requestId: c.get('requestId'), msg: 'Trimiterea e-mailului a eșuat', err: String(err) }));
      }
    }
    // același răspuns, fie că adresa are cont, fie că nu (altfel formularul ar dezvălui cine e înscris)
    return c.json({ ok: true }, 202);
  });

  app.post('/api/auth/reset', authLimit, async (c) => {
    const { token, password: p } = await body(c, resetBody);
    if (!(await auth.resetPassword(token, p))) {
      throw new HTTPException(400, { message: 'Linkul nu mai este valabil (a expirat sau a fost deja folosit). Cere unul nou.' });
    }
    clearSession(c);
    return c.json({ ok: true });
  });

  app.post('/api/account/password', requireUser, authLimit, async (c) => {
    const { current, next } = await body(c, changePasswordBody);
    if (!(await auth.changePassword(c.get('user')!.id, current, next, c.get('sessionToken')))) {
      throw new HTTPException(400, { message: 'Parola actuală nu este corectă.' });
    }
    return c.json({ ok: true });
  });

  app.delete('/api/account', requireUser, authLimit, async (c) => {
    const user = c.get('user')!;
    const { password: p } = await body(c, deleteAccountBody);
    if (!(await auth.checkPassword(user.id, p))) throw new HTTPException(400, { message: 'Parola nu este corectă.' });
    if (user.role === 'admin' && (await listUsers(db)).filter((u) => u.role === 'admin').length === 1) {
      throw new HTTPException(400, { message: 'Ești singurul administrator. Numește întâi pe altcineva administrator.' });
    }
    await auth.deleteUser(user.id);
    clearSession(c);
    return c.json({ ok: true });
  });

  // ——— administrare ———
  const admin = new Hono<Env>();
  admin.use('*', requireAdmin);

  admin.get('/stats', async (c) => {
    const days = [7, 30, 90].includes(Number(c.req.query('days'))) ? Number(c.req.query('days')) : 30;
    return c.json(await stats.dashboard(days));
  });

  admin.get('/articles', async (c) => c.json({ items: await listArticles(db, { includeDrafts: true }) }));
  admin.get('/articles/:slug', async (c) => {
    const a = await getArticle(db, c.req.param('slug'), { includeDrafts: true });
    if (!a) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return c.json(a);
  });
  admin.post('/articles', async (c) => {
    const data = await body(c, articleInput);
    if (!(await createArticle(db, data))) throw new HTTPException(409, { message: 'Există deja un articol cu această adresă.' });
    return c.json({ slug: data.slug }, 201);
  });
  admin.put('/articles/:slug', async (c) => {
    const data = await body(c, articleUpdate);
    if (!(await updateArticle(db, c.req.param('slug'), data))) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return c.json({ ok: true });
  });
  admin.post('/articles/:slug/publish', async (c) => {
    if (!(await setStatus(db, c.req.param('slug'), 'published'))) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return c.json({ ok: true, status: 'published' });
  });
  admin.post('/articles/:slug/unpublish', async (c) => {
    if (!(await setStatus(db, c.req.param('slug'), 'draft'))) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return c.json({ ok: true, status: 'draft' });
  });
  admin.delete('/articles/:slug', async (c) => {
    if (!(await deleteArticle(db, c.req.param('slug')))) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return c.json({ ok: true });
  });
  admin.post('/preview', async (c) => {
    const { bodyMd } = await body(c, previewBody);
    return c.json(renderMarkdown(bodyMd));
  });

  admin.get('/uploads', async (c) => c.json({ items: await files.list() }));
  admin.post('/uploads', async (c) => {
    const form = await c.req.parseBody().catch(() => null);
    const file = form?.file;
    if (!(file instanceof File)) throw new HTTPException(400, { message: 'Alege un fișier (câmpul „file”).' });
    const result = await files.save(file, c.get('user')!.id);
    if ('error' in result) throw new HTTPException(400, { message: result.error });
    return c.json(result.upload, 201);
  });
  admin.delete('/uploads/:id', async (c) => {
    if (!(await files.remove(idParam(c)))) throw new HTTPException(404, { message: 'Fișier inexistent.' });
    return c.json({ ok: true });
  });

  admin.get('/messages', async (c) => c.json({ items: await stats.messages() }));
  admin.post('/messages/:id/read', async (c) => c.json({ ok: await stats.markMessage(idParam(c), true) }));
  admin.post('/messages/:id/unread', async (c) => c.json({ ok: await stats.markMessage(idParam(c), false) }));
  admin.delete('/messages/:id', async (c) => {
    if (!(await stats.deleteMessage(idParam(c)))) throw new HTTPException(404, { message: 'Mesaj inexistent.' });
    return c.json({ ok: true });
  });

  admin.get('/users', async (c) => c.json({ items: await listUsers(db) }));
  admin.put('/users/:id/role', async (c) => {
    const id = idParam(c);
    if (id === c.get('user')!.id) throw new HTTPException(400, { message: 'Nu îți poți schimba singur rolul.' });
    const { role } = await body(c, roleBody);
    if (!(await setRole(db, id, role))) throw new HTTPException(404, { message: 'Utilizator inexistent.' });
    return c.json({ ok: true });
  });
  admin.delete('/users/:id', async (c) => {
    const id = idParam(c);
    if (id === c.get('user')!.id) throw new HTTPException(400, { message: 'Contul propriu se șterge din pagina „Contul meu”.' });
    await auth.deleteUser(id);
    return c.json({ ok: true });
  });

  app.route('/api/admin', admin);

  // ——— imaginile încărcate ———
  app.get('/uploads/:name', async (c) => {
    const name = c.req.param('name');
    if (!SAFE_NAME.test(name)) return c.notFound();
    const path = join(opts.uploadDir, name);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) return c.notFound();
    const ext = name.split('.').pop()!.toLowerCase();
    const type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext];
    if (!type) return c.notFound();
    c.header('Content-Type', type);
    c.header('Content-Length', String(info.size));
    // numele sunt unice (UUID), deci conținutul nu se schimbă niciodată: cache un an
    c.header('Cache-Control', 'public, max-age=31536000, immutable');
    c.header('Content-Security-Policy', "default-src 'none'");
    return c.body(Readable.toWeb(createReadStream(path)) as ReadableStream);
  });

  app.notFound((c) => c.json({ error: 'Ruta nu există.' }, 404));

  // erorile neprevăzute: le logăm complet pe server, dar clientul primește un mesaj generic
  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
    console.error(JSON.stringify({ level: 'error', requestId: c.get('requestId'), msg: err.message, stack: err.stack }));
    return c.json({ error: 'Eroare internă. Încearcă din nou.' }, 500);
  });

  return { app, auth };
}

const noStore: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
};

// citește și validează JSON-ul; la date greșite răspunde 400 cu motivul
async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new HTTPException(400, { message: 'Corpul cererii trebuie să fie JSON valid.' });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new HTTPException(400, { message: parsed.error.issues.map((i) => i.message).join('; ') });
  }
  return parsed.data;
}
