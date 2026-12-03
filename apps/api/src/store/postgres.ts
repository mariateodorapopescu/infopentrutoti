/**
 * Implementarea Store-ului peste PostgreSQL, cu Drizzle ORM și driverul `postgres` (postgres.js).
 *
 * Operațiile sunt „atomice”: două vizualizări simultane nu se pot călca pe picioare,
 * pentru că incrementarea se face în baza de date (views = views + 1), nu în JavaScript
 * (citește → adună → scrie, unde s-ar pierde actualizări). Voturile duble sunt oprite de
 * cheia primară + ON CONFLICT DO NOTHING, deci nici două cereri trimise în aceeași milisecundă
 * nu pot număra de două ori.
 */
import { and, desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema.js';
import { emptyCounts, type ArticleStats, type PollResult, type Store } from './types.js';

const { articleStats, articleFeedback, pollVotes, contactMessages } = schema;

export function createPostgresStore(url: string): Store {
  // un „pool” de conexiuni refolosite: deschiderea unei conexiuni noi la fiecare cerere ar fi lentă
  const client = postgres(url, { max: 10, idle_timeout: 30, connect_timeout: 10 });
  const db = drizzle(client, { schema });

  async function stats(slug: string): Promise<ArticleStats> {
    const [row] = await db.select({ views: articleStats.views }).from(articleStats).where(eq(articleStats.slug, slug));
    const [fb] = await db
      .select({
        helpful: sql<number>`count(*) filter (where ${articleFeedback.helpful})::int`,
        notHelpful: sql<number>`count(*) filter (where not ${articleFeedback.helpful})::int`,
      })
      .from(articleFeedback)
      .where(eq(articleFeedback.slug, slug));
    return { slug, views: row?.views ?? 0, helpful: fb?.helpful ?? 0, notHelpful: fb?.notHelpful ?? 0 };
  }

  async function poll(pollId: string, options: readonly string[], visitor?: string): Promise<PollResult> {
    const rows = await db
      .select({ option: pollVotes.option, n: sql<number>`count(*)::int` })
      .from(pollVotes)
      .where(eq(pollVotes.pollId, pollId))
      .groupBy(pollVotes.option);
    const counts = emptyCounts(options);
    let total = 0;
    for (const r of rows) {
      if (r.option in counts) counts[r.option] = r.n;
      total += r.n;
    }
    let voted: string | null = null;
    if (visitor) {
      const [mine] = await db
        .select({ option: pollVotes.option })
        .from(pollVotes)
        .where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.visitor, visitor)));
      voted = mine?.option ?? null;
    }
    return { pollId, counts, total, voted };
  }

  return {
    async addView(slug) {
      await db
        .insert(articleStats)
        .values({ slug, views: 1 })
        .onConflictDoUpdate({ target: articleStats.slug, set: { views: sql`${articleStats.views} + 1`, updatedAt: new Date() } });
      return stats(slug);
    },
    getStats: (slug) => stats(slug),
    async addFeedback(slug, visitor, helpful) {
      const inserted = await db.insert(articleFeedback).values({ slug, visitor, helpful }).onConflictDoNothing().returning();
      return { accepted: inserted.length > 0, stats: await stats(slug) };
    },
    async popular(limit) {
      return db
        .select({ slug: articleStats.slug, views: articleStats.views })
        .from(articleStats)
        .orderBy(desc(articleStats.views), articleStats.slug)
        .limit(limit);
    },
    getPoll: (pollId, options, visitor) => poll(pollId, options, visitor),
    async vote(pollId, options, option, visitor) {
      const inserted = await db.insert(pollVotes).values({ pollId, visitor, option }).onConflictDoNothing().returning();
      return { accepted: inserted.length > 0, result: await poll(pollId, options, visitor) };
    },
    async saveContact(msg) {
      await db.insert(contactMessages).values(msg);
    },
    async ping() {
      try {
        await client`select 1`;
        return true;
      } catch {
        return false;
      }
    },
    async close() {
      await client.end({ timeout: 5 });
    },
  };
}
