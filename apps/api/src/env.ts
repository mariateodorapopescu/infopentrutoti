/**
 * Configurația vine din variabile de mediu (principiul „12-factor app”):
 * același cod rulează local, în Docker și în producție, doar valorile diferă.
 * Zod validează la pornire: dacă lipsește ceva important, aplicația refuză să pornească,
 * în loc să crape mai târziu, la prima cerere.
 */
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  DATABASE_URL: z.string().url().optional(),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:4321')
    .transform((s) => s.split(',').map((o) => o.trim()).filter(Boolean)),
  HASH_SALT: z.string().min(16, 'HASH_SALT trebuie să aibă minim 16 caractere').default('dev-salt-nu-folosi-in-productie'),
  TRUST_PROXY: z.enum(['0', '1']).default('0').transform((v) => v === '1'),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configurație invalidă:\n${issues}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production') {
    if (!env.DATABASE_URL) throw new Error('În producție, DATABASE_URL este obligatoriu.');
    if (env.HASH_SALT.startsWith('dev-')) throw new Error('În producție, setează un HASH_SALT propriu.');
  }
  return env;
}
