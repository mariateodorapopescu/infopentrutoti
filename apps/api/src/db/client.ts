/**
 * Conexiunea la baza de date. Două variante, același cod pentru tot restul aplicației:
 *
 *  1. DATABASE_URL setat  → PostgreSQL adevărat (Docker, producție), prin driverul postgres.js.
 *  2. DATABASE_URL lipsă  → PGlite: PostgreSQL compilat în WebAssembly, care rulează în procesul
 *     Node, fără instalare. E tot PostgreSQL (aceleași tipuri, JSONB, CHECK-uri, tranzacții),
 *     NU SQLite, deci ce merge aici merge și în producție. Îl folosim la dezvoltare rapidă și în teste.
 *
 * Drizzle ORM primește oricare dintre ele și oferă același API tipizat.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle as drizzlePg, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate as migratePg } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './schema.js';

/** Tipul comun: ambele drivere expun același query builder Drizzle. */
export type Db = PostgresJsDatabase<typeof schema>;

export interface Database {
  db: Db;
  kind: 'postgres' | 'pglite';
  migrate(): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url));

export function connectPostgres(url: string): Database {
  // un „pool” de conexiuni refolosite: deschiderea unei conexiuni noi la fiecare cerere ar fi lentă
  const client = postgres(url, { max: 10, idle_timeout: 30, connect_timeout: 10, onnotice: () => {} });
  const db = drizzlePg(client, { schema });
  return {
    db,
    kind: 'postgres',
    migrate: () => migratePg(db, { migrationsFolder: MIGRATIONS }),
    ping: () => client`select 1`.then(() => true, () => false),
    close: () => client.end({ timeout: 5 }),
  };
}

/** `dataDir` gol = totul în memorie (teste); altfel datele rămân pe disc între reporniri. */
export function connectPglite(dataDir?: string, existing?: PGlite): Database & { pg: PGlite } {
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const pg = existing ?? new PGlite(dataDir);
  const db = drizzlePglite(pg, { schema }) as unknown as Db;
  return {
    db,
    pg,
    kind: 'pglite',
    migrate: () => migratePglite(drizzlePglite(pg), { migrationsFolder: MIGRATIONS }),
    ping: () => db.execute(sql`select 1`).then(() => true, () => false),
    close: () => pg.close(),
  };
}
