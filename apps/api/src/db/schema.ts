/**
 * Schema bazei de date, scrisă în TypeScript cu Drizzle ORM.
 * Din acest fișier, `npm run db:generate` produce migrațiile SQL din ./drizzle
 * (fișiere versionate în git: oricine vede exact cum a evoluat baza de date).
 *
 * Decizii de proiectare:
 *  - Voturile se păstrează câte un rând per vizitator (nu doar un contor). Așa,
 *    cheia primară (sondaj, vizitator) împiedică votul dublu chiar la nivelul bazei de date.
 *  - „Vizitatorul” este un hash SHA-256 (64 caractere), niciodată IP-ul brut (GDPR).
 *  - Parolele, token-urile de sesiune și cele de resetare NU se salvează niciodată în clar:
 *    parola ca hash scrypt, token-urile ca hash SHA-256. Cine fură baza de date nu se poate
 *    conecta cu ce găsește în ea.
 *  - CHECK-urile din baza de date sunt ultima linie de apărare dacă validarea din cod ar fi ocolită.
 */
import { sql } from 'drizzle-orm';
import {
  bigint, boolean, check, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, varchar,
} from 'drizzle-orm/pg-core';

const now = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

// ——— conținut ———

export interface PollConfig { id: string; question: string; options: { id: string; label: string }[] }
export interface Step { title: string; text: string; image: string }
export interface TocItem { slug: string; text: string }

export const articles = pgTable('articles', {
  slug: varchar('slug', { length: 80 }).primaryKey(),
  title: varchar('title', { length: 160 }).notNull(),
  description: varchar('description', { length: 220 }).notNull(),
  category: varchar('category', { length: 20 }).notNull(),
  /** materia, doar pentru categoria „facultate” (ex: uso, mps) */
  subject: varchar('subject', { length: 20 }),
  position: integer('position').notNull().default(99),
  featured: boolean('featured').notNull().default(false),
  lab: varchar('lab', { length: 30 }),
  poll: jsonb('poll').$type<PollConfig>(),
  steps: jsonb('steps').$type<Step[]>(),
  coverUrl: text('cover_url'),
  /** numele vechii pagini .html (pentru redirect 301) */
  legacy: varchar('legacy', { length: 120 }),
  bodyMd: text('body_md').notNull(),
  /** HTML-ul generat din Markdown la salvare (curățat de cod periculos) */
  bodyHtml: text('body_html').notNull(),
  toc: jsonb('toc').$type<TocItem[]>().notNull().default([]),
  readingMinutes: integer('reading_minutes').notNull().default(1),
  /** text fără diacritice și litere mici, folosit la căutare */
  searchText: text('search_text').notNull().default(''),
  status: varchar('status', { length: 12 }).notNull().default('draft'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: now('created_at'),
  updatedAt: now('updated_at'),
}, (t) => [
  check('articles_status', sql`${t.status} in ('draft', 'published')`),
  check('articles_category', sql`${t.category} in ('diverse', 'tic', 'lectii', 'probleme', 'facultate')`),
  // materia apare doar la laboratoarele de facultate, și acolo e obligatorie
  check('articles_subject', sql`(${t.category} = 'facultate') = (${t.subject} is not null)`),
  check('articles_slug_format', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  index('articles_status_idx').on(t.status, t.category, t.position),
]);

/** Ce articole din seed/ au fost deja importate. Așa, un articol nou adăugat în seed/ apare
 *  și într-o bază existentă, dar unul șters din /admin nu „învie” la repornire. */
export const contentSeed = pgTable('content_seed', {
  slug: varchar('slug', { length: 80 }).primaryKey(),
  seededAt: now('seeded_at'),
});

export const uploads = pgTable('uploads', {
  id: serial('id').primaryKey(),
  filename: varchar('filename', { length: 80 }).notNull().unique(),
  originalName: varchar('original_name', { length: 200 }).notNull(),
  mime: varchar('mime', { length: 40 }).notNull(),
  size: integer('size').notNull(),
  uploadedBy: integer('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: now('created_at'),
});

// ——— statistici ———

export const articleStats = pgTable('article_stats', {
  slug: varchar('slug', { length: 80 }).primaryKey(),
  views: bigint('views', { mode: 'number' }).notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('views_non_negative', sql`${t.views} >= 0`),
  index('article_stats_views_idx').on(t.views.desc()),
]);

/** Vizualizări pe zile: din ele se desenează graficul din panoul de administrare. */
export const articleViewsDaily = pgTable('article_views_daily', {
  slug: varchar('slug', { length: 80 }).notNull(),
  day: date('day', { mode: 'string' }).notNull(),
  views: integer('views').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.slug, t.day] }), index('article_views_daily_day_idx').on(t.day)]);

export const articleFeedback = pgTable('article_feedback', {
  slug: varchar('slug', { length: 80 }).notNull(),
  visitor: varchar('visitor_hash', { length: 64 }).notNull(),
  helpful: boolean('helpful').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.slug, t.visitor] })]);

export const pollVotes = pgTable('poll_votes', {
  pollId: varchar('poll_id', { length: 80 }).notNull(),
  visitor: varchar('visitor_hash', { length: 64 }).notNull(),
  option: varchar('option', { length: 80 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.pollId, t.visitor] })]);

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  message: text('message').notNull(),
  visitor: varchar('visitor_hash', { length: 64 }).notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('message_length', sql`char_length(${t.message}) between 10 and 5000`),
  index('contact_messages_created_idx').on(t.createdAt.desc()),
]);

// ——— conturi ———

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  /** salvat mereu cu litere mici, ca „Ana@x.ro” și „ana@x.ro” să fie același cont */
  email: varchar('email', { length: 254 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 10 }).notNull().default('user'),
  createdAt: now('created_at'),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
}, (t) => [
  uniqueIndex('users_email_unique').on(t.email),
  check('users_role', sql`${t.role} in ('user', 'admin')`),
  check('users_email_lower', sql`${t.email} = lower(${t.email})`),
]);

export const sessions = pgTable('sessions', {
  /** SHA-256 al token-ului din cookie; token-ul în sine există doar în browser */
  idHash: varchar('id_hash', { length: 64 }).primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: now('created_at'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)]);

export const passwordResets = pgTable('password_resets', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: now('created_at'),
}, (t) => [index('password_resets_user_idx').on(t.userId)]);
