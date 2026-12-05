/**
 * Interacțiunile vizitatorilor (vizualizări, feedback, voturi, mesaje) și statisticile pentru /admin.
 *
 * Operațiile sunt „atomice”: două vizualizări simultane nu se pot călca pe picioare,
 * pentru că incrementarea se face în baza de date (views = views + 1), nu în JavaScript
 * (citește → adună → scrie, unde s-ar pierde actualizări). Voturile duble sunt oprite de
 * cheia primară + ON CONFLICT DO NOTHING, deci nici două cereri trimise în aceeași milisecundă
 * nu pot număra de două ori.
 */
import { and, count, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import type { Db } from './db/client.js';
import {
  articleFeedback, articles, articleStats, articleViewsDaily, contactMessages, pollVotes, users, type PollConfig,
} from './db/schema.js';

export interface ArticleStats { slug: string; views: number; helpful: number; notHelpful: number }
export interface PollResult { pollId: string; counts: Record<string, number>; total: number; voted: string | null }

const today = () => new Date().toISOString().slice(0, 10);

export function createStats(db: Db) {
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
    const counts = Object.fromEntries(options.map((o) => [o, 0])) as Record<string, number>;
    let total = 0;
    for (const r of rows) {
      if (r.option in counts) counts[r.option] = r.n;
      total += r.n;
    }
    let voted: string | null = null;
    if (visitor) {
      const [mine] = await db.select({ option: pollVotes.option }).from(pollVotes).where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.visitor, visitor)));
      voted = mine?.option ?? null;
    }
    return { pollId, counts, total, voted };
  }

  return {
    stats,
    poll,

    async addView(slug: string) {
      await db.transaction(async (tx) => {
        await tx
          .insert(articleStats)
          .values({ slug, views: 1 })
          .onConflictDoUpdate({ target: articleStats.slug, set: { views: sql`${articleStats.views} + 1`, updatedAt: new Date() } });
        await tx
          .insert(articleViewsDaily)
          .values({ slug, day: today(), views: 1 })
          .onConflictDoUpdate({ target: [articleViewsDaily.slug, articleViewsDaily.day], set: { views: sql`${articleViewsDaily.views} + 1` } });
      });
      return stats(slug);
    },

    async addFeedback(slug: string, visitor: string, helpful: boolean) {
      const inserted = await db.insert(articleFeedback).values({ slug, visitor, helpful }).onConflictDoNothing().returning();
      return { accepted: inserted.length > 0, stats: await stats(slug) };
    },

    /** Cele mai citite articole publicate. */
    async popular(limit: number) {
      return db
        .select({ slug: articleStats.slug, views: articleStats.views })
        .from(articleStats)
        .innerJoin(articles, and(eq(articles.slug, articleStats.slug), eq(articles.status, 'published')))
        .orderBy(desc(articleStats.views), articleStats.slug)
        .limit(limit);
    },

    async vote(cfg: PollConfig, option: string, visitor: string) {
      const inserted = await db.insert(pollVotes).values({ pollId: cfg.id, visitor, option }).onConflictDoNothing().returning();
      return { accepted: inserted.length > 0, result: await poll(cfg.id, cfg.options.map((o) => o.id), visitor) };
    },

    async saveContact(msg: { name: string; email: string; message: string; visitor: string }) {
      await db.insert(contactMessages).values(msg);
    },

    // ——— pentru panoul de administrare ———

    async dashboard(days = 30) {
      const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
      const daily = await db
        .select({ day: articleViewsDaily.day, views: sql<number>`sum(${articleViewsDaily.views})::int` })
        .from(articleViewsDaily)
        .where(gte(articleViewsDaily.day, since))
        .groupBy(articleViewsDaily.day)
        .orderBy(articleViewsDaily.day);
      // completăm zilele fără vizite cu 0, ca graficul să nu „sară” peste ele
      const byDay = new Map(daily.map((d) => [d.day, d.views]));
      const series = Array.from({ length: days }, (_, i) => {
        const day = new Date(Date.parse(since) + i * 86_400_000).toISOString().slice(0, 10);
        return { day, views: byDay.get(day) ?? 0 };
      });

      const top = await db
        .select({ slug: articleViewsDaily.slug, title: articles.title, views: sql<number>`sum(${articleViewsDaily.views})::int` })
        .from(articleViewsDaily)
        .leftJoin(articles, eq(articles.slug, articleViewsDaily.slug))
        .where(gte(articleViewsDaily.day, since))
        .groupBy(articleViewsDaily.slug, articles.title)
        .orderBy(desc(sql`sum(${articleViewsDaily.views})`))
        .limit(8);

      const [totals] = await db
        .select({
          published: sql<number>`count(*) filter (where ${articles.status} = 'published')::int`,
          drafts: sql<number>`count(*) filter (where ${articles.status} = 'draft')::int`,
        })
        .from(articles);
      const [allViews] = await db.select({ n: sql<number>`coalesce(sum(${articleStats.views}), 0)::int` }).from(articleStats);
      const [fb] = await db
        .select({
          helpful: sql<number>`count(*) filter (where ${articleFeedback.helpful})::int`,
          total: sql<number>`count(*)::int`,
        })
        .from(articleFeedback);
      const [u] = await db
        .select({
          total: sql<number>`count(*)::int`,
          recent: sql<number>`count(*) filter (where ${users.createdAt} >= now() - interval '30 days')::int`,
          active: sql<number>`count(*) filter (where ${users.lastLoginAt} >= now() - interval '30 days')::int`,
        })
        .from(users);
      const [unread] = await db.select({ n: count() }).from(contactMessages).where(isNull(contactMessages.readAt));

      const polls = await db.select({ slug: articles.slug, poll: articles.poll }).from(articles).where(sql`${articles.poll} is not null`);
      const pollResults = await Promise.all(
        polls.map(async (p) => ({ slug: p.slug, question: p.poll!.question, labels: p.poll!.options, ...(await poll(p.poll!.id, p.poll!.options.map((o) => o.id))) })),
      );

      return {
        days,
        series,
        viewsInPeriod: series.reduce((s, d) => s + d.views, 0),
        viewsAllTime: allViews?.n ?? 0,
        top,
        articles: totals ?? { published: 0, drafts: 0 },
        feedback: { helpful: fb?.helpful ?? 0, total: fb?.total ?? 0 },
        users: u ?? { total: 0, recent: 0, active: 0 },
        unreadMessages: unread?.n ?? 0,
        polls: pollResults,
      };
    },

    async messages() {
      return db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(200);
    },
    async markMessage(id: number, read: boolean) {
      const rows = await db.update(contactMessages).set({ readAt: read ? new Date() : null }).where(eq(contactMessages.id, id)).returning({ id: contactMessages.id });
      return rows.length > 0;
    },
    async deleteMessage(id: number) {
      const rows = await db.delete(contactMessages).where(eq(contactMessages.id, id)).returning({ id: contactMessages.id });
      return rows.length > 0;
    },
  };
}
export type Stats = ReturnType<typeof createStats>;
