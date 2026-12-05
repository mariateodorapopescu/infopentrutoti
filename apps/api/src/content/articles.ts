/**
 * Tot ce ține de articole: validare, salvare, publicare, citire și căutare.
 * Rutele HTTP (app.ts) doar apelează aceste funcții; logica stă aici, ușor de testat.
 */
import { and, asc, eq, ilike, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { articleFeedback, articles, articleStats, articleViewsDaily, pollVotes } from '../db/schema.js';
import { fold, renderMarkdown } from './markdown.js';

export const CATEGORIES = ['diverse', 'tic', 'lectii', 'probleme', 'facultate'] as const;
/** materiile de la Calculatoare (ACS UPB) pentru care există laboratoare */
export const SUBJECTS = ['uso', 'mps', 'pl'] as const;
export const LABS = ['cifre', 'operatori', 'bucle', 'transformator', 'matematica', 'fisiere', 'primele-n', 'chmod'] as const;
const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** imagini: doar adrese relative din /uploads sau https:// (niciodată javascript: sau data:) */
const imageUrl = z.string().trim().max(500).regex(/^(\/uploads\/[\w.-]+|https:\/\/\S+)$/, 'Imaginea trebuie să fie din /uploads/ sau o adresă https://');

const articleBase = z.object({
  slug: z.string().trim().min(3).max(80).regex(slugRe, 'Adresa poate conține doar litere mici, cifre și cratime (ex: instalare-windows-11)'),
  title: z.string().trim().min(3, 'Titlul e prea scurt').max(160),
  description: z.string().trim().min(10, 'Descrierea e prea scurtă').max(220, 'Descrierea are peste 220 de caractere'),
  category: z.enum(CATEGORIES),
  subject: z.enum(SUBJECTS).nullable().default(null),
  position: z.coerce.number().int().min(0).max(999).default(99),
  featured: z.boolean().default(false),
  lab: z.enum(LABS).nullable().default(null),
  poll: z
    .object({
      id: z.string().regex(slugRe),
      question: z.string().trim().min(3).max(200),
      options: z.array(z.object({ id: z.string().regex(slugRe), label: z.string().trim().min(1).max(80) })).min(2).max(6),
    })
    .nullable()
    .default(null),
  steps: z
    .array(z.object({ title: z.string().trim().min(1).max(120), text: z.string().trim().min(1).max(1000), image: imageUrl }))
    .max(40)
    .nullable()
    .default(null),
  coverUrl: imageUrl.nullable().default(null),
  legacy: z.string().trim().max(120).nullable().default(null),
  bodyMd: z.string().max(200_000),
});
/** Materia e obligatorie la „facultate” și interzisă în rest (aceeași regulă ca în baza de date). */
const subjectRule = (a: { category: string; subject: string | null }, ctx: z.RefinementCtx) => {
  if (a.category === 'facultate' && !a.subject) ctx.addIssue({ code: 'custom', path: ['subject'], message: 'Alege materia laboratorului.' });
  if (a.category !== 'facultate' && a.subject) ctx.addIssue({ code: 'custom', path: ['subject'], message: 'Materia se alege doar la categoria Facultate.' });
};
export const articleInput = articleBase.superRefine(subjectRule);
export type ArticleInput = z.infer<typeof articleInput>;
/** la editare, adresa (slug-ul) nu se mai schimbă: link-urile deja distribuite trebuie să meargă */
export const articleUpdate = articleBase.omit({ slug: true }).superRefine(subjectRule);

function toRow(input: Omit<ArticleInput, 'slug'>) {
  const { html, toc, minutes } = renderMarkdown(input.bodyMd);
  return {
    ...input,
    bodyHtml: html,
    toc,
    readingMinutes: minutes,
    searchText: fold([input.title, input.description, input.bodyMd].join('\n')),
    updatedAt: new Date(),
  };
}

const summaryCols = {
  slug: articles.slug,
  title: articles.title,
  description: articles.description,
  category: articles.category,
  subject: articles.subject,
  position: articles.position,
  featured: articles.featured,
  lab: articles.lab,
  coverUrl: articles.coverUrl,
  readingMinutes: articles.readingMinutes,
  hasSteps: sql<boolean>`${articles.steps} is not null`,
  status: articles.status,
  publishedAt: articles.publishedAt,
  updatedAt: articles.updatedAt,
  views: sql<number>`coalesce(${articleStats.views}, 0)::int`,
};
const order = [sql`array_position(array['diverse','tic','lectii','probleme','facultate']::varchar[], ${articles.category})`, asc(articles.subject), asc(articles.position), asc(articles.slug)];

export async function listArticles(db: Db, opts: { includeDrafts?: boolean; category?: string } = {}) {
  const where = and(
    opts.includeDrafts ? undefined : eq(articles.status, 'published'),
    opts.category ? eq(articles.category, opts.category) : undefined,
  );
  return db.select(summaryCols).from(articles).leftJoin(articleStats, eq(articleStats.slug, articles.slug)).where(where).orderBy(...order);
}

export async function getArticle(db: Db, slug: string, opts: { includeDrafts?: boolean } = {}) {
  const [row] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.slug, slug), opts.includeDrafts ? undefined : eq(articles.status, 'published')));
  if (!row) return null;
  const { searchText: _s, ...rest } = row;
  return rest;
}

/**
 * Articolul + vecinii (anterior/următor), în ordinea de pe site.
 * Laboratoarele de facultate au vecini doar din aceeași materie (Lab 8 → Lab 9),
 * iar restul articolelor nu „sar” într-un laborator.
 */
export async function getPublicArticle(db: Db, slug: string) {
  const article = await getArticle(db, slug);
  if (!article) return null;
  const sameTrack = article.subject
    ? and(eq(articles.status, 'published'), eq(articles.subject, article.subject))
    : and(eq(articles.status, 'published'), sql`${articles.subject} is null`);
  const all = await db.select({ slug: articles.slug, title: articles.title }).from(articles).where(sameTrack).orderBy(...order);
  const i = all.findIndex((a) => a.slug === slug);
  const { bodyMd: _md, ...pub } = article;
  return { ...pub, prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
}

export async function isPublished(db: Db, slug: string) {
  const [row] = await db.select({ s: articles.slug }).from(articles).where(and(eq(articles.slug, slug), eq(articles.status, 'published')));
  return Boolean(row);
}

/** Sondajul aparține unui articol publicat; altfel nu se poate vota (nu umplem baza de date cu gunoi). */
export async function findPoll(db: Db, pollId: string) {
  const [row] = await db
    .select({ poll: articles.poll })
    .from(articles)
    .where(and(eq(articles.status, 'published'), sql`${articles.poll}->>'id' = ${pollId}`));
  return row?.poll ?? null;
}

export async function createArticle(db: Db, input: ArticleInput, status: 'draft' | 'published' = 'draft') {
  const { slug, ...rest } = input;
  const inserted = await db
    .insert(articles)
    .values({ slug, ...toRow(rest), status, publishedAt: status === 'published' ? new Date() : null })
    .onConflictDoNothing()
    .returning({ slug: articles.slug });
  return inserted.length > 0;
}

export async function updateArticle(db: Db, slug: string, input: z.infer<typeof articleUpdate>) {
  const rows = await db.update(articles).set(toRow(input)).where(eq(articles.slug, slug)).returning({ slug: articles.slug });
  return rows.length > 0;
}

export async function setStatus(db: Db, slug: string, status: 'draft' | 'published') {
  const rows = await db
    .update(articles)
    .set({
      status,
      updatedAt: new Date(),
      // păstrăm data primei publicări; la retragere nu o ștergem
      publishedAt: status === 'published' ? sql`coalesce(${articles.publishedAt}, now())` : articles.publishedAt,
    })
    .where(eq(articles.slug, slug))
    .returning({ slug: articles.slug });
  return rows.length > 0;
}

/** Ștergerea definitivă ia cu ea și statisticile articolului, într-o singură tranzacție. */
export async function deleteArticle(db: Db, slug: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(articles).where(eq(articles.slug, slug)).returning({ poll: articles.poll });
    if (!row) return false;
    await tx.delete(articleStats).where(eq(articleStats.slug, slug));
    await tx.delete(articleViewsDaily).where(eq(articleViewsDaily.slug, slug));
    await tx.delete(articleFeedback).where(eq(articleFeedback.slug, slug));
    if (row.poll) await tx.delete(pollVotes).where(eq(pollVotes.pollId, row.poll.id));
    return true;
  });
}

/**
 * Căutare simplă și previzibilă: fiecare cuvânt trebuie să apară (în titlu, descriere sau text),
 * fără să conteze diacriticele. Titlurile care se potrivesc vin primele.
 */
export async function searchArticles(db: Db, q: string, limit = 10) {
  const words = fold(q).split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
  if (!words.length) return [];
  // % și _ au sens special în LIKE; le „scăpăm” ca să fie căutate ca text obișnuit
  const like = (w: string) => `%${w.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const rows = await db
    .select({ slug: articles.slug, title: articles.title, description: articles.description, category: articles.category, searchText: articles.searchText })
    .from(articles)
    .where(and(eq(articles.status, 'published'), ...words.map((w) => ilike(articles.searchText, like(w)))))
    .limit(50);
  const scored = rows.map((r) => {
    const t = fold(r.title);
    const score = words.reduce((s, w) => s + (t.includes(w) ? 10 : 0) + (fold(r.description).includes(w) ? 3 : 0), 0);
    const first = words[0]!;
    const at = r.searchText.indexOf(first);
    const raw = r.searchText.slice(Math.max(0, at - 60), at + 120).replace(/[#*`>\[\]()_]/g, ' ').replace(/\s+/g, ' ').trim();
    return { slug: r.slug, title: r.title, description: r.description, category: r.category, excerpt: raw, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _s, ...r }) => r);
}

export async function legacyRedirects(db: Db) {
  return db
    .select({ legacy: articles.legacy, slug: articles.slug })
    .from(articles)
    .where(and(eq(articles.status, 'published'), sql`${articles.legacy} is not null`));
}

