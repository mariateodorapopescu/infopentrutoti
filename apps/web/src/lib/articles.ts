import { getCollection, type CollectionEntry } from 'astro:content';
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from '@/data/site';

export type Article = CollectionEntry<'articole'>;

/** Toate articolele, ordonate după categorie, apoi după câmpul `order`. */
export async function getArticles(): Promise<Article[]> {
  const all = await getCollection('articole');
  return all.sort(
    (a, b) =>
      CATEGORY_KEYS.indexOf(a.data.category) - CATEGORY_KEYS.indexOf(b.data.category) ||
      a.data.order - b.data.order,
  );
}

export async function getByCategory(): Promise<Record<CategoryKey, Article[]>> {
  const articles = await getArticles();
  const groups = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, [] as Article[]])) as Record<CategoryKey, Article[]>;
  for (const a of articles) groups[a.data.category].push(a);
  return groups;
}

/** Timp estimat de citire: ~200 de cuvinte pe minut (media pentru texte tehnice). */
export function readingMinutes(markdown: string | undefined): number {
  const words = (markdown ?? '').replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export const categoryOf = (a: Article) => CATEGORIES[a.data.category];
export const urlOf = (a: Article) => `/articole/${a.id}`;
