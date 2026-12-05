/**
 * Conținutul inițial: cele 17 articole scrise în Markdown (seed/articole/*.md) și imaginile lor.
 * Se încarcă automat DOAR dacă tabelul `articles` e gol (prima pornire). După aceea, sursa
 * adevărului este baza de date, iar articolele se editează din panoul /admin.
 * Așa, o ștergere făcută din panou nu e „înviată” la următoarea repornire.
 */
import { copyFile, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { count } from 'drizzle-orm';
import { parse as parseYaml } from 'yaml';
import type { Db } from '../db/client.js';
import { articles, uploads } from '../db/schema.js';
import { articleInput, createArticle } from './articles.js';

const SEED = fileURLToPath(new URL('../../seed', import.meta.url));
const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

/** „./img/so1.jpg” din Markdown devine „/uploads/so1.jpg” (servit de API). */
const toUpload = (p: unknown) => (typeof p === 'string' ? `/uploads/${p.replace(/^\.?\/?img\//, '')}` : null);

export function parseArticleFile(slug: string, source: string) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(source);
  if (!m) throw new Error(`${slug}: lipsește antetul (frontmatter)`);
  const fm = parseYaml(m[1]!) as Record<string, unknown>;
  return articleInput.parse({
    slug,
    title: fm.title,
    description: fm.description,
    category: fm.category,
    position: fm.order ?? 99,
    featured: fm.featured ?? false,
    lab: fm.lab ?? null,
    poll: fm.poll ?? null,
    steps: Array.isArray(fm.steps) ? fm.steps.map((s: Record<string, unknown>) => ({ ...s, image: toUpload(s.image) })) : null,
    coverUrl: toUpload(fm.cover),
    legacy: fm.legacy ?? null,
    bodyMd: m[2]!.trim() + '\n',
  });
}

export async function seedIfEmpty(db: Db, uploadDir: string, log = console.log) {
  const [row] = await db.select({ n: count() }).from(articles);
  if ((row?.n ?? 0) > 0) return 0;

  await mkdir(uploadDir, { recursive: true });
  for (const name of await readdir(join(SEED, 'img'))) {
    const ext = name.split('.').pop()!.toLowerCase();
    const src = join(SEED, 'img', name);
    await copyFile(src, join(uploadDir, name));
    await db
      .insert(uploads)
      .values({ filename: name, originalName: name, mime: MIME[ext] ?? 'application/octet-stream', size: (await stat(src)).size })
      .onConflictDoNothing();
  }

  let n = 0;
  for (const file of (await readdir(join(SEED, 'articole'))).filter((f) => f.endsWith('.md')).sort()) {
    const input = parseArticleFile(file.replace(/\.md$/, ''), await readFile(join(SEED, 'articole', file), 'utf8'));
    if (await createArticle(db, input, 'published')) n++;
  }
  log(`Am încărcat ${n} articole inițiale.`);
  return n;
}
