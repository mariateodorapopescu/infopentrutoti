/**
 * Aplică migrațiile din ./drizzle pe baza de date din DATABASE_URL.
 * Rulează înainte de pornirea serverului (în Docker, automat). Drizzle ține evidența
 * migrațiilor deja aplicate într-un tabel propriu, deci e sigur să-l rulezi de mai multe ori.
 */
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export async function runMigrations(url: string) {
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const folder = fileURLToPath(new URL('../drizzle', import.meta.url));
    await migrate(drizzle(client), { migrationsFolder: folder });
  } finally {
    await client.end();
  }
}

// rulat direct: `node dist/migrate.js`
if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Setează DATABASE_URL.');
  await runMigrations(url);
  console.log('Migrațiile au fost aplicate.');
}
