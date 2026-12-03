/**
 * Schema bazei de date, scrisă în TypeScript cu Drizzle ORM.
 * Din acest fișier, `npm run db:generate` produce migrațiile SQL din ./drizzle
 * (fișiere versionate în git: oricine vede exact cum a evoluat baza de date).
 *
 * Decizii de proiectare:
 *  - Voturile se păstrează câte un rând per vizitator (nu doar un contor). Așa,
 *    cheia primară (sondaj, vizitator) împiedică votul dublu chiar la nivelul bazei de date,
 *    iar totalurile se calculează cu COUNT(*) ... GROUP BY.
 *  - „Vizitatorul” este un hash SHA-256 (64 caractere), niciodată IP-ul brut (GDPR).
 *  - CHECK-urile din baza de date sunt ultima linie de apărare dacă validarea din cod ar fi ocolită.
 */
import { sql } from 'drizzle-orm';
import { bigint, boolean, check, index, pgTable, primaryKey, serial, text, timestamp, varchar } from 'drizzle-orm/pg-core';

export const articleStats = pgTable('article_stats', {
  slug: varchar('slug', { length: 80 }).primaryKey(),
  views: bigint('views', { mode: 'number' }).notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('views_non_negative', sql`${t.views} >= 0`),
  index('article_stats_views_idx').on(t.views.desc()),
]);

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
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('message_length', sql`char_length(${t.message}) between 10 and 5000`),
  index('contact_messages_created_idx').on(t.createdAt.desc()),
]);
