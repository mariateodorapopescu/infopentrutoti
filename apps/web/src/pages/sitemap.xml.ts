import type { APIRoute } from 'astro';
import { CATEGORY_KEYS, SUBJECT_KEYS, categoryHref } from '@/data/site';
import { getArticles } from '@/lib/articles';

/**
 * Harta site-ului pentru motoarele de căutare, generată din articolele PUBLICATE în acest moment.
 * (Înainte o genera @astrojs/sitemap la build; acum articolele se schimbă din /admin, fără build.)
 */
export const GET: APIRoute = async ({ site }) => {
  const articles = await getArticles();
  const url = (path: string, lastmod?: string) =>
    `  <url><loc>${new URL(path, site)}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}</url>`;
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    url('/'),
    url('/articole'),
    ...CATEGORY_KEYS.map((c) => url(categoryHref(c))),
    // doar materiile care au deja laboratoare publicate
    ...SUBJECT_KEYS.filter((m) => articles.some((a) => a.subject === m)).map((m) => url(`/facultate/${m}`)),
    ...articles.map((a) => url(`/articole/${a.slug}`, a.updatedAt)),
    url('/despre'),
    url('/contact'),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
};
