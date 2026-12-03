/**
 * Aplicația HTTP (framework-ul Hono). Aici se leagă totul:
 * middleware-uri de securitate → validarea datelor → Store (baza de date).
 *
 * `createApp` primește dependențele ca parametri (Store, configurație, funcția care află IP-ul).
 * Asta se numește „dependency injection” și e motivul pentru care testele pot rula
 * aplicația reală fără server și fără bază de date.
 */
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import { isKnownPoll, isKnownSlug, isPollOption, POLLS } from './catalog.js';
import { rateLimit } from './rate-limit.js';
import type { Store } from './store/types.js';
import { visitorHash } from './visitor.js';

export interface AppOptions {
  store: Store;
  allowedOrigins: string[];
  hashSalt: string;
  /** Află IP-ul clientului (diferit în Node, în teste sau în spatele unui proxy). */
  clientIp: (c: Context) => string;
  /** Limite configurabile, ca testele să le poată micșora. */
  limits?: { writesPerMinute?: number; contactPerHour?: number };
}

const feedbackBody = z.object({ helpful: z.boolean() });
const voteBody = z.object({ option: z.string().min(1).max(80) });
const contactBody = z.object({
  name: z.string().trim().min(2, 'Numele e prea scurt').max(100),
  email: z.email('Adresa de e-mail nu pare validă').max(254),
  message: z.string().trim().min(10, 'Mesajul e prea scurt').max(5000),
  // „honeypot”: câmp invizibil pentru oameni; roboții îl completează și se dau singuri de gol
  website: z.string().max(200).optional(),
});

export function createApp(opts: AppOptions) {
  const { store, hashSalt, clientIp } = opts;
  const writesPerMinute = opts.limits?.writesPerMinute ?? 60;
  const contactPerHour = opts.limits?.contactPerHour ?? 5;

  const app = new Hono();
  const visitorOf = (c: Context) => visitorHash(hashSalt, clientIp(c), c.req.header('user-agent') ?? '');

  // ——— middleware-uri globale ———
  app.use('*', requestId());
  app.use('*', secureHeaders()); // X-Content-Type-Options, X-Frame-Options, HSTS etc.
  app.use(
    '/api/*',
    cors({
      origin: (origin) => (opts.allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['content-type'],
      maxAge: 86400,
    }),
  );
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Cererea e prea mare.' }, 413) }));

  const writeLimit = rateLimit({ windowMs: 60_000, max: writesPerMinute, key: clientIp });
  const contactLimit = rateLimit({ windowMs: 3_600_000, max: contactPerHour, key: clientIp });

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

  const requireSlug = (c: Context) => {
    const slug = c.req.param('slug') ?? '';
    if (!isKnownSlug(slug)) throw new HTTPException(404, { message: 'Articol inexistent.' });
    return slug;
  };
  const requirePoll = (c: Context) => {
    const id = c.req.param('id') ?? '';
    if (!isKnownPoll(id)) throw new HTTPException(404, { message: 'Sondaj inexistent.' });
    return { id, options: POLLS[id]! };
  };

  // ——— rute ———
  app.get('/health', async (c) => {
    const db = await store.ping();
    return c.json({ status: db ? 'ok' : 'degraded', db }, db ? 200 : 503);
  });

  app.get('/api/articles/popular', async (c) => {
    const limit = Math.min(Math.max(Number(c.req.query('limit')) || 5, 1), 20);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ items: await store.popular(limit) });
  });

  app.get('/api/articles/:slug/stats', async (c) => c.json(await store.getStats(requireSlug(c))));

  app.post('/api/articles/:slug/view', writeLimit, async (c) => c.json(await store.addView(requireSlug(c))));

  app.post('/api/articles/:slug/feedback', writeLimit, async (c) => {
    const slug = requireSlug(c);
    const { helpful } = await body(c, feedbackBody);
    const { accepted, stats } = await store.addFeedback(slug, visitorOf(c), helpful);
    return c.json({ ...stats, accepted }, accepted ? 201 : 200);
  });

  app.get('/api/polls/:id', async (c) => {
    const { id, options } = requirePoll(c);
    return c.json(await store.getPoll(id, options, visitorOf(c)));
  });

  app.post('/api/polls/:id/vote', writeLimit, async (c) => {
    const { id, options } = requirePoll(c);
    const { option } = await body(c, voteBody);
    if (!isPollOption(id, option)) throw new HTTPException(400, { message: 'Opțiune inexistentă.' });
    const { accepted, result } = await store.vote(id, options, option, visitorOf(c));
    return c.json({ ...result, accepted }, accepted ? 201 : 200);
  });

  app.post('/api/contact', contactLimit, async (c) => {
    const data = await body(c, contactBody);
    // robotul primește „succes”, ca să nu afle că a fost prins
    if (data.website) return c.json({ ok: true }, 202);
    await store.saveContact({ name: data.name, email: data.email, message: data.message, visitor: visitorOf(c) });
    return c.json({ ok: true }, 201);
  });

  app.notFound((c) => c.json({ error: 'Ruta nu există.' }, 404));

  // erorile neprevăzute: le logăm complet pe server, dar clientul primește un mesaj generic
  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
    console.error(JSON.stringify({ level: 'error', requestId: c.get('requestId'), msg: err.message, stack: err.stack }));
    return c.json({ error: 'Eroare internă. Încearcă din nou.' }, 500);
  });

  return app;
}
