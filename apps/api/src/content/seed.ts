/**
 * Conținutul inițial: articolele scrise în Markdown (seed/articole/*.md) și imaginile lor.
 * Fiecare fișier se importă o singură dată (vezi seedContent). După aceea, sursa
 * adevărului este baza de date, iar articolele se editează din panoul /admin.
 * Așa, o ștergere făcută din panou nu e „înviată” la următoarea repornire.
 */
import { copyFile, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { count, inArray } from 'drizzle-orm';
import { parse as parseYaml } from 'yaml';
import type { Db } from '../db/client.js';
import { articles, contentSeed, uploads } from '../db/schema.js';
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
    subject: fm.subject ?? null,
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

async function copyImages(db: Db, uploadDir: string, only?: Set<string>) {
  await mkdir(uploadDir, { recursive: true });
  for (const name of await readdir(join(SEED, 'img'))) {
    if (only && !only.has(name)) continue;
    const ext = name.split('.').pop()!.toLowerCase();
    const src = join(SEED, 'img', name);
    await copyFile(src, join(uploadDir, name));
    await db
      .insert(uploads)
      .values({ filename: name, originalName: name, mime: MIME[ext] ?? 'application/octet-stream', size: (await stat(src)).size })
      .onConflictDoNothing();
  }
}

/**
 * Importă articolele din seed/ care n-au mai fost importate niciodată (tabelul content_seed ține minte).
 * - prima pornire: toate articolele + toate imaginile;
 * - mai târziu: doar articolele noi adăugate în seed/ (ex: laboratoarele de facultate),
 *   fără să atingă ce ai modificat sau șters din /admin.
 */
export async function seedContent(db: Db, uploadDir: string, log = console.log) {
  const files = (await readdir(join(SEED, 'articole'))).filter((f) => f.endsWith('.md')).sort();
  const slugs = files.map((f) => f.replace(/\.md$/, ''));
  const done = new Set((await db.select({ slug: contentSeed.slug }).from(contentSeed).where(inArray(contentSeed.slug, slugs))).map((r) => r.slug));
  const todo = slugs.filter((s) => !done.has(s));
  if (todo.length === 0) return 0;

  const [row] = await db.select({ n: count() }).from(articles);
  const fresh = (row?.n ?? 0) === 0;
  const inputs = await Promise.all(todo.map(async (slug) => parseArticleFile(slug, await readFile(join(SEED, 'articole', `${slug}.md`), 'utf8'))));
  if (fresh) await copyImages(db, uploadDir);
  else {
    // doar imaginile folosite de articolele noi
    const used = new Set(inputs.flatMap((a) => [a.coverUrl, ...(a.steps ?? []).map((s) => s.image)]).filter((u): u is string => Boolean(u)).map((u) => u.replace('/uploads/', '')));
    if (used.size) await copyImages(db, uploadDir, used);
  }

  let n = 0;
  for (const input of inputs) {
    if (await createArticle(db, input, 'published')) n++;
    await db.insert(contentSeed).values({ slug: input.slug }).onConflictDoNothing();
  }
  log(fresh ? `Am încărcat ${n} articole inițiale.` : `Am adăugat ${n} articole noi din seed/.`);
  return n;
}
