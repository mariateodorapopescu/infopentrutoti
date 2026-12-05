/**
 * Aplicația HTTP (framework-ul Express 5). Aici se leagă totul:
 * middleware-uri de securitate → autentificare → validarea datelor → baza de date.
 *
 * Cum lucrează Express: fiecare cerere trece, în ordine, printr-un șir de funcții
 * `(req, res, next)` numite „middleware-uri”. Fiecare poate răspunde (res.json(...)) sau poate
 * da cererea mai departe (next()). Rutele (app.get, app.post...) sunt și ele middleware-uri,
 * doar că se potrivesc pe o anumită metodă + cale. Express 5 prinde singur erorile aruncate
 * din funcțiile `async` și le trimite la handlerul de erori de la final.
 *
 * `createApp` primește dependențele ca parametri (baza de date, trimiterea e-mailurilor,
 * funcția care află IP-ul...). Asta se numește „dependency injection” și e motivul pentru care
 * testele pot rula aplicația reală fără Docker și fără SMTP.
 *
 * Harta rutelor:
 *   publice     GET  /api/articles, /api/articles/:slug, /api/search, /api/polls/:id ...
 *               POST /api/articles/:slug/view|feedback, /api/polls/:id/vote, /api/contact
 *   conturi     POST /api/auth/register|login|logout|forgot|reset   GET /api/auth/me
 *               POST /api/account/password   DELETE /api/account
 *   admin       /api/admin/... (doar pentru rolul „admin”)
 *   fișiere     GET  /uploads/:nume
 */
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler, type Request, type RequestHandler, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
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
  clientIp: (req: Request) => string;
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

/** Ce păstrăm despre cererea curentă în `res.locals` (un obiect pe care Express îl dă fiecărei cereri). */
interface Locals { requestId: string; user: PublicUser | null; sessionToken: string | undefined }
const locals = (res: Response) => res.locals as Locals;

/** O eroare „așteptată”, cu codul HTTP și mesajul pe care le vede utilizatorul. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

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
const REQUEST_ID = /^[\w-]{1,255}$/;
const IMAGE_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

/** Dimensiunea maximă a corpului cererii: mică peste tot, mai mare doar unde e nevoie. */
const maxBodyFor = (path: string) =>
  path === '/api/admin/uploads' ? MAX_UPLOAD + 64 * 1024 : path.startsWith('/api/admin/') ? 512 * 1024 : 16 * 1024;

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

  const app = express();
  const visitorOf = (req: Request) => visitorHash(hashSalt, clientIp(req), req.get('user-agent') ?? '');

  // ——— middleware-uri globale ———
  // fiecare cerere primește un id; apare în antetul X-Request-Id și în loguri, ca o eroare să poată fi găsită
  app.use((req, res, next) => {
    const incoming = req.get('x-request-id');
    const id = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    locals(res).requestId = id;
    res.set('X-Request-Id', id);
    next();
  });
  // Helmet pune antetele de securitate: X-Content-Type-Options, X-Frame-Options, HSTS etc.
  // (și scoate „X-Powered-By: Express”, ca să nu anunțăm cu ce e făcut serverul)
  app.use(helmet());
  app.use(
    '/api',
    cors({
      // doar site-urile din listă primesc antetul Access-Control-Allow-Origin
      origin: (origin, cb) => cb(null, origin && opts.allowedOrigins.includes(origin) ? origin : false),
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['content-type'],
      credentials: true,
      maxAge: 86400,
    }),
  );

  // Protecție CSRF: o cerere care modifică ceva și vine de pe ALT site e refuzată.
  // Browserele trimit mereu antetul Origin la POST/PUT/DELETE; îl comparăm cu lista albă.
  // (În plus, cookie-ul de sesiune e SameSite=Lax, deci nici nu pleacă spre noi de pe alt site.)
  app.use('/api', (req, res, next) => {
    if (UNSAFE.has(req.method)) {
      const origin = req.get('origin');
      if ((origin && !opts.allowedOrigins.includes(origin)) || req.get('sec-fetch-site') === 'cross-site') {
        res.status(403).json({ error: 'Cerere refuzată (altă origine).' });
        return;
      }
    }
    next();
  });

  // Cererile prea mari sunt oprite înainte să fie citite (după antetul Content-Length).
  // Parserul JSON de mai jos verifică încă o dată, pe octeții primiți efectiv.
  app.use('/api', (req, _res, next) => {
    const length = Number(req.get('content-length') ?? 0);
    if (length > maxBodyFor(req.originalUrl.split('?')[0]!)) throw new HttpError(413, 'Cererea e prea mare.');
    next();
  });

  // JSON → req.body. Acceptăm orice Content-Type în afară de multipart (încărcările de fișiere).
  const jsonParser = (limit: number) =>
    express.json({ limit, strict: false, type: (req) => !String(req.headers['content-type'] ?? '').startsWith('multipart/') });
  const adminJson = jsonParser(512 * 1024);
  const publicJson = jsonParser(16 * 1024);
  app.use('/api', (req, res, next) => (req.originalUrl.startsWith('/api/admin/') ? adminJson : publicJson)(req, res, next));

  // cine face cererea? (null = vizitator neconectat)
  app.use('/api', cookieParser(), async (req, res, next) => {
    const raw: unknown = req.cookies?.[SESSION_COOKIE];
    const token = typeof raw === 'string' ? raw : undefined;
    locals(res).sessionToken = token;
    locals(res).user = await auth.userFromToken(token);
    next();
  });

  // răspunsurile care depind de cont nu au voie să ajungă în vreun cache intermediar
  app.use(['/api/auth', '/api/account', '/api/admin'], noStore);

  const writeLimit = rateLimit({ windowMs: 60_000, max: L.writes, key: clientIp });
  const contactLimit = rateLimit({ windowMs: 3_600_000, max: L.contact, key: clientIp });
  const authLimit = rateLimit({ windowMs: 15 * 60_000, max: L.auth, key: clientIp });
  const forgotLimit = rateLimit({ windowMs: 3_600_000, max: L.forgot, key: clientIp });

  const requireUser: RequestHandler = (_req, res, next) => {
    if (!locals(res).user) throw new HttpError(401, 'Trebuie să te conectezi.');
    next();
  };
  const requireAdmin: RequestHandler = (_req, res, next) => {
    const user = locals(res).user;
    if (!user) throw new HttpError(401, 'Trebuie să te conectezi.');
    if (user.role !== 'admin') throw new HttpError(403, 'Doar administratorii au acces aici.');
    next();
  };
  /** utilizatorul conectat (folosit doar după requireUser / requireAdmin, deci sigur există) */
  const currentUser = (res: Response) => locals(res).user!;

  const setSession = (res: Response, token: string, expires: Date) =>
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: opts.secureCookies,
      sameSite: 'lax',
      path: '/',
      expires,
      maxAge: SESSION_DAYS * 86_400_000, // în Express, maxAge e în milisecunde
    });
  const clearSession = (res: Response) =>
    res.clearCookie(SESSION_COOKIE, { path: '/', secure: opts.secureCookies, httpOnly: true, sameSite: 'lax' });

  const param = (req: Request, name: string) => String(req.params[name] ?? '');
  const query = (req: Request, name: string) => (typeof req.query[name] === 'string' ? (req.query[name] as string) : undefined);
  const requirePublished = async (req: Request) => {
    const slug = param(req, 'slug');
    if (slug.length > 80 || !(await isPublished(db, slug))) throw new HttpError(404, 'Articol inexistent.');
    return slug;
  };
  const idParam = (req: Request) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'Id invalid.');
    return id;
  };

  // ——— sănătate ———
  app.get('/health', async (_req, res) => {
    const ok = await database.ping();
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', db: ok });
  });

  // ——— articole (public) ———
  app.get('/api/articles', async (req, res) => {
    const category = query(req, 'category');
    if (category && !(CATEGORIES as readonly string[]).includes(category)) throw new HttpError(400, 'Categorie inexistentă.');
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ items: await listArticles(db, { category }) });
  });

  app.get('/api/articles/popular', async (req, res) => {
    const n = Math.min(Math.max(Number(query(req, 'limit')) || 5, 1), 20);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ items: await stats.popular(n) });
  });

  app.get('/api/articles/:slug', async (req, res) => {
    const a = await getPublicArticle(db, param(req, 'slug'));
    if (!a) throw new HttpError(404, 'Articol inexistent.');
    res.set('Cache-Control', 'public, max-age=30');
    res.json(a);
  });

  app.get('/api/articles/:slug/stats', async (req, res) => {
    res.json(await stats.stats(await requirePublished(req)));
  });
  app.post('/api/articles/:slug/view', writeLimit, async (req, res) => {
    res.json(await stats.addView(await requirePublished(req)));
  });
  app.post('/api/articles/:slug/feedback', writeLimit, async (req, res) => {
    const slug = await requirePublished(req);
    const { helpful } = body(req, feedbackBody);
    const { accepted, stats: s } = await stats.addFeedback(slug, visitorOf(req), helpful);
    res.status(accepted ? 201 : 200).json({ ...s, accepted });
  });

  app.get('/api/search', async (req, res) => {
    const q = (query(req, 'q') ?? '').slice(0, 100);
    res.json({ items: await searchArticles(db, q) });
  });

  // ——— sondaje ———
  const requirePoll = async (req: Request) => {
    const cfg = await findPoll(db, param(req, 'id'));
    if (!cfg) throw new HttpError(404, 'Sondaj inexistent.');
    return cfg;
  };
  app.get('/api/polls/:id', async (req, res) => {
    const cfg = await requirePoll(req);
    res.json(await stats.poll(cfg.id, cfg.options.map((o) => o.id), visitorOf(req)));
  });
  app.post('/api/polls/:id/vote', writeLimit, async (req, res) => {
    const cfg = await requirePoll(req);
    const { option } = body(req, voteBody);
    if (!cfg.options.some((o) => o.id === option)) throw new HttpError(400, 'Opțiune inexistentă.');
    const { accepted, result } = await stats.vote(cfg, option, visitorOf(req));
    res.status(accepted ? 201 : 200).json({ ...result, accepted });
  });

  // ——— contact ———
  app.post('/api/contact', contactLimit, async (req, res) => {
    const data = body(req, contactBody);
    // robotul primește „succes”, ca să nu afle că a fost prins
    if (data.website) {
      res.status(202).json({ ok: true });
      return;
    }
    await stats.saveContact({ name: data.name, email: data.email, message: data.message, visitor: visitorOf(req) });
    res.status(201).json({ ok: true });
  });

  // ——— conturi ———
  app.post('/api/auth/register', authLimit, async (req, res) => {
    const data = body(req, registerBody);
    const user = await auth.register(data);
    if (!user) throw new HttpError(409, 'Există deja un cont cu această adresă. Te poți conecta sau îți poți reseta parola.');
    const { token, expiresAt } = await auth.startSession(user.id);
    setSession(res, token, expiresAt);
    res.status(201).json({ user });
  });

  app.post('/api/auth/login', authLimit, async (req, res) => {
    const { email: e, password: p } = body(req, loginBody);
    const result = await auth.login(e, p);
    // același mesaj pentru „nu există contul” și „parolă greșită”: nu dezvăluim ce adrese au cont
    if (!result) throw new HttpError(401, 'E-mailul sau parola nu sunt corecte.');
    setSession(res, result.token, result.expiresAt);
    res.json({ user: result.user });
  });

  app.post('/api/auth/logout', async (_req, res) => {
    await auth.logout(locals(res).sessionToken);
    clearSession(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (_req, res) => {
    const user = locals(res).user;
    if (user) res.json({ user });
    else res.status(401).json({ user: null });
  });

  app.post('/api/auth/forgot', forgotLimit, async (req, res) => {
    const { email: e } = body(req, forgotBody);
    const reset = await auth.createReset(e);
    if (reset) {
      const link = `${opts.siteUrl.replace(/\/$/, '')}/cont/resetare-parola?token=${encodeURIComponent(reset.token)}`;
      try {
        await opts.mailer(resetPasswordMail(reset.user.email, reset.user.name, link));
      } catch (err) {
        console.error(JSON.stringify({ level: 'error', requestId: locals(res).requestId, msg: 'Trimiterea e-mailului a eșuat', err: String(err) }));
      }
    }
    // același răspuns, fie că adresa are cont, fie că nu (altfel formularul ar dezvălui cine e înscris)
    res.status(202).json({ ok: true });
  });

  app.post('/api/auth/reset', authLimit, async (req, res) => {
    const { token, password: p } = body(req, resetBody);
    if (!(await auth.resetPassword(token, p))) {
      throw new HttpError(400, 'Linkul nu mai este valabil (a expirat sau a fost deja folosit). Cere unul nou.');
    }
    clearSession(res);
    res.json({ ok: true });
  });

  app.post('/api/account/password', requireUser, authLimit, async (req, res) => {
    const { current, next } = body(req, changePasswordBody);
    if (!(await auth.changePassword(currentUser(res).id, current, next, locals(res).sessionToken))) {
      throw new HttpError(400, 'Parola actuală nu este corectă.');
    }
    res.json({ ok: true });
  });

  app.delete('/api/account', requireUser, authLimit, async (req, res) => {
    const user = currentUser(res);
    const { password: p } = body(req, deleteAccountBody);
    if (!(await auth.checkPassword(user.id, p))) throw new HttpError(400, 'Parola nu este corectă.');
    if (user.role === 'admin' && (await listUsers(db)).filter((u) => u.role === 'admin').length === 1) {
      throw new HttpError(400, 'Ești singurul administrator. Numește întâi pe altcineva administrator.');
    }
    await auth.deleteUser(user.id);
    clearSession(res);
    res.json({ ok: true });
  });

  // ——— administrare ———
  // un Router e o „mini-aplicație”: are rutele lui și se montează sub un prefix (/api/admin)
  const admin = express.Router();
  admin.use(requireAdmin);

  admin.get('/stats', async (req, res) => {
    const asked = Number(query(req, 'days'));
    res.json(await stats.dashboard([7, 30, 90].includes(asked) ? asked : 30));
  });

  admin.get('/articles', async (_req, res) => {
    res.json({ items: await listArticles(db, { includeDrafts: true }) });
  });
  admin.get('/articles/:slug', async (req, res) => {
    const a = await getArticle(db, param(req, 'slug'), { includeDrafts: true });
    if (!a) throw new HttpError(404, 'Articol inexistent.');
    res.json(a);
  });
  admin.post('/articles', async (req, res) => {
    const data = body(req, articleInput);
    if (!(await createArticle(db, data))) throw new HttpError(409, 'Există deja un articol cu această adresă.');
    res.status(201).json({ slug: data.slug });
  });
  admin.put('/articles/:slug', async (req, res) => {
    const data = body(req, articleUpdate);
    if (!(await updateArticle(db, param(req, 'slug'), data))) throw new HttpError(404, 'Articol inexistent.');
    res.json({ ok: true });
  });
  admin.post('/articles/:slug/publish', async (req, res) => {
    if (!(await setStatus(db, param(req, 'slug'), 'published'))) throw new HttpError(404, 'Articol inexistent.');
    res.json({ ok: true, status: 'published' });
  });
  admin.post('/articles/:slug/unpublish', async (req, res) => {
    if (!(await setStatus(db, param(req, 'slug'), 'draft'))) throw new HttpError(404, 'Articol inexistent.');
    res.json({ ok: true, status: 'draft' });
  });
  admin.delete('/articles/:slug', async (req, res) => {
    if (!(await deleteArticle(db, param(req, 'slug')))) throw new HttpError(404, 'Articol inexistent.');
    res.json({ ok: true });
  });
  admin.post('/preview', async (req, res) => {
    const { bodyMd } = body(req, previewBody);
    res.json(renderMarkdown(bodyMd));
  });

  // Multer citește formularele „multipart/form-data” (cele cu fișiere). Ținem fișierul în memorie
  // (maximum 5 MB), apoi uploads.ts îi verifică primii octeți și îl scrie pe disc sub un nume aleator.
  const readUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD, files: 1, fields: 5 } }).single('file');
  admin.get('/uploads', async (_req, res) => {
    res.json({ items: await files.list() });
  });
  admin.post('/uploads', async (req, res) => {
    try {
      await new Promise<void>((resolve, reject) => readUpload(req, res, (err?: unknown) => (err ? reject(err) : resolve())));
    } catch (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') throw new HttpError(400, 'Fișierul depășește 5 MB.');
      throw new HttpError(400, 'Alege un fișier (câmpul „file”).');
    }
    if (!req.file) throw new HttpError(400, 'Alege un fișier (câmpul „file”).');
    // busboy (folosit de multer) citește numele fișierului ca latin1; îl refacem în UTF-8 (diacritice)
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const file = new File([new Uint8Array(req.file.buffer)], name, { type: req.file.mimetype });
    const result = await files.save(file, currentUser(res).id);
    if (!('upload' in result)) throw new HttpError(400, result.error);
    res.status(201).json(result.upload);
  });
  admin.delete('/uploads/:id', async (req, res) => {
    if (!(await files.remove(idParam(req)))) throw new HttpError(404, 'Fișier inexistent.');
    res.json({ ok: true });
  });

  admin.get('/messages', async (_req, res) => {
    res.json({ items: await stats.messages() });
  });
  admin.post('/messages/:id/read', async (req, res) => {
    res.json({ ok: await stats.markMessage(idParam(req), true) });
  });
  admin.post('/messages/:id/unread', async (req, res) => {
    res.json({ ok: await stats.markMessage(idParam(req), false) });
  });
  admin.delete('/messages/:id', async (req, res) => {
    if (!(await stats.deleteMessage(idParam(req)))) throw new HttpError(404, 'Mesaj inexistent.');
    res.json({ ok: true });
  });

  admin.get('/users', async (_req, res) => {
    res.json({ items: await listUsers(db) });
  });
  admin.put('/users/:id/role', async (req, res) => {
    const id = idParam(req);
    if (id === currentUser(res).id) throw new HttpError(400, 'Nu îți poți schimba singur rolul.');
    const { role } = body(req, roleBody);
    if (!(await setRole(db, id, role))) throw new HttpError(404, 'Utilizator inexistent.');
    res.json({ ok: true });
  });
  admin.delete('/users/:id', async (req, res) => {
    const id = idParam(req);
    if (id === currentUser(res).id) throw new HttpError(400, 'Contul propriu se șterge din pagina „Contul meu”.');
    await auth.deleteUser(id);
    res.json({ ok: true });
  });

  app.use('/api/admin', admin);

  // ——— imaginile încărcate ———
  app.get('/uploads/:name', async (req, res, next) => {
    const name = param(req, 'name');
    const type = IMAGE_TYPES[name.split('.').pop()!.toLowerCase()];
    if (!SAFE_NAME.test(name) || !type) return next(); // next() fără eroare → ajunge la „Ruta nu există”
    const path = join(opts.uploadDir, name);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) return next();
    res.set({
      'Content-Type': type,
      'Content-Length': String(info.size),
      // numele sunt unice (UUID), deci conținutul nu se schimbă niciodată: cache un an
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'",
    });
    createReadStream(path).pipe(res);
  });

  // nicio rută nu s-a potrivit
  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta nu există.' });
  });

  // Handlerul de erori (are 4 parametri, așa îl recunoaște Express).
  // Erorile noastre (HttpError) și cele ale parserului JSON au un mesaj pentru utilizator;
  // cele neprevăzute le logăm complet pe server, dar clientul primește un mesaj generic.
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    const type = (err as { type?: string } | null)?.type;
    if (type === 'entity.too.large') {
      res.status(413).json({ error: 'Cererea e prea mare.' });
      return;
    }
    if (type === 'entity.parse.failed' || type === 'charset.unsupported' || type === 'encoding.unsupported') {
      res.status(400).json({ error: 'Corpul cererii trebuie să fie JSON valid.' });
      return;
    }
    const e = err instanceof Error ? err : new Error(String(err));
    console.error(JSON.stringify({ level: 'error', requestId: locals(res).requestId, msg: e.message, stack: e.stack }));
    if (res.headersSent) return;
    res.status(500).json({ error: 'Eroare internă. Încearcă din nou.' });
  };
  app.use(onError);

  return { app, auth };
}

const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

// validează JSON-ul deja citit de express.json(); la date greșite răspunde 400 cu motivul
function body<T>(req: Request, schema: z.ZodType<T>): T {
  if (req.body === undefined) throw new HttpError(400, 'Corpul cererii trebuie să fie JSON valid.');
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues.map((i) => i.message).join('; '));
  return parsed.data;
}
