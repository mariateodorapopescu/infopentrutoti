/**
 * Configurația vine din variabile de mediu (principiul „12-factor app”):
 * același cod rulează local, în Docker și în producție, doar valorile diferă.
 * Zod validează la pornire: dacă lipsește ceva important, aplicația refuză să pornească,
 * în loc să crape mai târziu, la prima cerere.
 */
import { z } from 'zod';

const flag = (def: '0' | '1') => z.enum(['0', '1']).default(def).transform((v) => v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  /** PostgreSQL adevărat. Dacă lipsește, pornim PGlite (tot PostgreSQL, dar în proces) în PGLITE_DIR. */
  DATABASE_URL: z.string().url().optional(),
  PGLITE_DIR: z.string().default('.data/pglite'),
  UPLOAD_DIR: z.string().default('.data/uploads'),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:4321')
    .transform((s) => s.split(',').map((o) => o.trim()).filter(Boolean)),
  /** adresa publică a site-ului (pentru linkul din e-mailul de resetare a parolei) */
  SITE_URL: z.string().url().default('http://localhost:4321'),
  HASH_SALT: z.string().min(16, 'HASH_SALT trebuie să aibă minim 16 caractere').default('dev-salt-nu-folosi-in-productie'),
  TRUST_PROXY: flag('0'),
  /** cookie doar prin HTTPS; implicit activ în producție */
  COOKIE_SECURE: z.enum(['0', '1']).optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(1026),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_SECURE: flag('0'),
  MAIL_FROM: z.string().default('Info pentru toți <nu-raspunde@infopentrutoti.local>'),
  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(12, 'ADMIN_PASSWORD trebuie să aibă minim 12 caractere').optional(),
});

export type Env = z.infer<typeof schema> & { secureCookies: boolean };

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configurație invalidă:\n${issues}`);
  }
  const env = parsed.data;
  const prod = env.NODE_ENV === 'production';
  if (prod) {
    if (!env.DATABASE_URL) throw new Error('În producție, DATABASE_URL este obligatoriu.');
    if (env.HASH_SALT.startsWith('dev-')) throw new Error('În producție, setează un HASH_SALT propriu.');
  }
  const secureCookies = env.COOKIE_SECURE ? env.COOKIE_SECURE === '1' : prod;
  return { ...env, secureCookies };
}
