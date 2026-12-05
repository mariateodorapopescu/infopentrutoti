/**
 * Teste de integrare pe un PostgreSQL „de server” (nu PGlite). Rulează doar dacă e setat
 * TEST_DATABASE_URL (în CI, GitHub Actions pornește un container Postgres special pentru ele).
 * ATENȚIE: golește baza de date, deci folosește una dedicată testelor.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initMarkdown } from '../src/content/markdown.js';
import { seedContent } from '../src/content/seed.js';
import { connectPostgres, type Database } from '../src/db/client.js';
import { createStats, type Stats } from '../src/stats.js';
import { createAuth } from '../src/auth/service.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('PostgreSQL', () => {
  let database: Database;
  let stats: Stats;

  beforeAll(async () => {
    const sql = postgres(url!, { max: 1, onnotice: () => {} });
    await sql`drop schema if exists public cascade`;
    await sql`drop schema if exists drizzle cascade`;
    await sql`create schema public`;
    await sql.end();
    database = connectPostgres(url!);
    await database.migrate();
    await initMarkdown();
    await seedContent(database.db, mkdtempSync(join(tmpdir(), 'ipt-')), () => {});
    stats = createStats(database.db);
  });
  afterAll(async () => database?.close());

  it('incrementează atomic vizualizările, chiar și în paralel', async () => {
    await Promise.all(Array.from({ length: 50 }, () => stats.addView('usb-3-1')));
    expect((await stats.stats('usb-3-1')).views).toBe(50);
    const d = await stats.dashboard(7);
    expect(d.series.at(-1)!.views).toBe(50);
  });

  it('oprește votul dublu chiar dacă cererile vin simultan', async () => {
    const cfg = { id: 'android-vs-ios', question: '?', options: [{ id: 'android', label: 'A' }, { id: 'ios', label: 'I' }] };
    const results = await Promise.all([stats.vote(cfg, 'android', 'v1'), stats.vote(cfg, 'ios', 'v1'), stats.vote(cfg, 'ios', 'v2')]);
    expect(results.filter((r) => r.accepted)).toHaveLength(2);
    expect((await stats.poll('android-vs-ios', ['android', 'ios'], 'v2')).total).toBe(2);
  });

  it('un link de resetare folosit simultan de două ori reușește o singură dată', async () => {
    const auth = createAuth(database.db, { N: 1024, r: 8, p: 1 });
    await auth.register({ name: 'Ana', email: 'ana@example.com', password: 'o-parola-lunga-123' });
    const reset = await auth.createReset('ana@example.com');
    const results = await Promise.all([auth.resetPassword(reset!.token, 'parola-noua-1-xyz'), auth.resetPassword(reset!.token, 'parola-noua-2-xyz')]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('constrângerile din baza de date opresc datele greșite', async () => {
    const sql = postgres(url!, { max: 1, onnotice: () => {} });
    await expect(sql`insert into users (email, name, password_hash) values ('MARE@x.ro', 'x', 'h')`).rejects.toThrow();
    await expect(sql`update articles set status = 'altceva' where slug = 'usb-3-1'`).rejects.toThrow();
    await sql.end();
  });
});
