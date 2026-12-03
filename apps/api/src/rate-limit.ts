/**
 * Limitare a numărului de cereri (rate limiting), algoritmul „fereastră fixă”:
 * fiecare IP are voie la `max` cereri într-un interval de `windowMs` milisecunde.
 * Protejează împotriva spam-ului (ex: pe formularul de contact) și a umflării artificiale a voturilor.
 *
 * Limitare cunoscută: contoarele stau în memoria procesului. Cu mai multe instanțe ale API-ului
 * în paralel, fiecare are contoarele ei; atunci se mută contoarele în Redis (vezi docs/ARHITECTURA.md).
 */
import type { MiddlewareHandler } from 'hono';

interface Options { windowMs: number; max: number; key: (c: Parameters<MiddlewareHandler>[0]) => string }

export function rateLimit({ windowMs, max, key }: Options): MiddlewareHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = Date.now();

  return async (c, next) => {
    const now = Date.now();
    // curățăm din când în când intrările expirate, ca memoria să nu crească la infinit
    if (now - lastSweep > windowMs) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      lastSweep = now;
    }
    const k = key(c);
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count++;
    const remaining = Math.max(0, max - entry.count);
    c.header('RateLimit-Limit', String(max));
    c.header('RateLimit-Remaining', String(remaining));
    c.header('RateLimit-Reset', String(Math.ceil((entry.resetAt - now) / 1000)));
    if (entry.count > max) {
      c.header('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return c.json({ error: 'Prea multe cereri. Încearcă din nou puțin mai târziu.' }, 429);
    }
    await next();
  };
}
