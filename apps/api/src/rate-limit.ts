/**
 * Limitare a numărului de cereri (rate limiting), algoritmul „fereastră fixă”:
 * fiecare IP are voie la `max` cereri într-un interval de `windowMs` milisecunde.
 * Protejează împotriva spam-ului (ex: pe formularul de contact) și a umflării artificiale a voturilor.
 *
 * Limitare cunoscută: contoarele stau în memoria procesului. Cu mai multe instanțe ale API-ului
 * în paralel, fiecare are contoarele ei; atunci se mută contoarele în Redis (vezi docs/ARHITECTURA.md).
 */
import type { Request, RequestHandler } from 'express';

interface Options { windowMs: number; max: number; key: (req: Request) => string }

export function rateLimit({ windowMs, max, key }: Options): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = Date.now();

  return (req, res, next) => {
    const now = Date.now();
    // curățăm din când în când intrările expirate, ca memoria să nu crească la infinit
    if (now - lastSweep > windowMs) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      lastSweep = now;
    }
    const k = key(req);
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count++;
    const remaining = Math.max(0, max - entry.count);
    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(remaining));
    res.set('RateLimit-Reset', String(Math.ceil((entry.resetAt - now) / 1000)));
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      res.status(429).json({ error: 'Prea multe cereri. Încearcă din nou puțin mai târziu.' });
      return;
    }
    next();
  };
}
