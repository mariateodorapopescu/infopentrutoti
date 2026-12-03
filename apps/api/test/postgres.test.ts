/**
 * Teste de integrare pe un PostgreSQL adevărat. Rulează doar dacă e setat TEST_DATABASE_URL
 * (în CI, GitHub Actions pornește un container Postgres special pentru ele).
 * ATENȚIE: golește tabelele, deci folosește o bază de date dedicată testelor.
 */
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../src/migrate.js';
import { createPostgresStore } from '../src/store/postgres.js';
import type { Store } from '../src/store/types.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('PostgreSQL store', () => {
  let store: Store;

  beforeAll(async () => {
    await runMigrations(url!);
    const sql = postgres(url!, { max: 1, onnotice: () => {} });
    await sql`truncate article_stats, article_feedback, poll_votes, contact_messages restart identity`;
    await sql.end();
    store = createPostgresStore(url!);
  });
  afterAll(async () => store?.close());

  it('incrementează atomic vizualizările, chiar și în paralel', async () => {
    await Promise.all(Array.from({ length: 50 }, () => store.addView('usb-3-1')));
    expect((await store.getStats('usb-3-1')).views).toBe(50);
  });

  it('oprește votul dublu chiar dacă cererile vin simultan', async () => {
    const opts = ['android', 'ios'] as const;
    const results = await Promise.all([
      store.vote('android-vs-ios', opts, 'android', 'v1'),
      store.vote('android-vs-ios', opts, 'ios', 'v1'),
      store.vote('android-vs-ios', opts, 'ios', 'v2'),
    ]);
    expect(results.filter((r) => r.accepted)).toHaveLength(2);
    const poll = await store.getPoll('android-vs-ios', opts, 'v2');
    expect(poll.total).toBe(2);
    expect(poll.voted).toBe('ios');
  });

  it('feedback: unul per vizitator', async () => {
    expect((await store.addFeedback('fisiere-cpp', 'v1', true)).accepted).toBe(true);
    expect((await store.addFeedback('fisiere-cpp', 'v1', false)).accepted).toBe(false);
    expect(await store.getStats('fisiere-cpp')).toMatchObject({ helpful: 1, notHelpful: 0 });
  });

  it('cele mai citite + mesaje de contact + ping', async () => {
    await store.addView('algoritm-cifre');
    expect((await store.popular(1))[0]).toEqual({ slug: 'usb-3-1', views: 50 });
    await store.saveContact({ name: 'Ana', email: 'ana@example.com', message: 'Un mesaj de test suficient de lung.', visitor: 'v1' });
    expect(await store.ping()).toBe(true);
  });
});
