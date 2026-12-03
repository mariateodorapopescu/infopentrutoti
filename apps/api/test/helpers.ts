import type { Context } from 'hono';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/store/memory.js';

/** Construiește aplicația cu stocare în memorie; IP-ul vine din antetul de test `x-test-ip`. */
export function makeApp(limits?: { writesPerMinute?: number; contactPerHour?: number }) {
  const store = createMemoryStore();
  const app = createApp({
    store,
    allowedOrigins: ['https://site.test'],
    hashSalt: 'sare-de-test-suficient-de-lunga',
    clientIp: (c: Context) => c.req.header('x-test-ip') ?? '1.1.1.1',
    limits,
  });
  const post = (path: string, body: unknown, ip = '1.1.1.1') =>
    app.request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-ip': ip },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  const get = (path: string, ip = '1.1.1.1') => app.request(path, { headers: { 'x-test-ip': ip } });
  return { app, store, post, get };
}
