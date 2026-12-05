/**
 * Articolele vin acum din API (PostgreSQL), nu din fișiere Markdown.
 * Aceste funcții rulează DOAR pe server (în paginile .astro), la fiecare cerere, deci un articol
 * publicat sau retras din panoul /admin apare/dispare imediat, fără un nou build.
 *
 * API_INTERNAL_URL = adresa API-ului văzută de serverul Astro (în Docker: http://api:8787).
 * Se citește la rulare (process.env), nu la build, ca aceeași imagine Docker să meargă oriunde.
 */
import { CATEGORIES, CATEGORY_KEYS, SUBJECTS, type CategoryKey, type SubjectKey } from '@/data/site';

export const API_INTERNAL = (process.env.API_INTERNAL_URL ?? 'http://localhost:8787').replace(/\/$/, '');

export interface ArticleSummary {
  slug: string;
  title: string;
  description: string;
  category: CategoryKey;
  /** materia, doar la categoria „facultate” (uso, mps, pl) */
  subject: SubjectKey | null;
  position: number;
  featured: boolean;
  lab: string | null;
  coverUrl: string | null;
  readingMinutes: number;
  hasSteps: boolean;
  status: 'draft' | 'published';
  views: number;
  updatedAt: string;
}
export interface Step { title: string; text: string; image: string }
export interface PollConfig { id: string; question: string; options: { id: string; label: string }[] }
export interface ArticleFull extends Omit<ArticleSummary, 'hasSteps' | 'views'> {
  bodyHtml: string;
  toc: { slug: string; text: string }[];
  steps: Step[] | null;
  poll: PollConfig | null;
  publishedAt: string | null;
  updatedAt: string;
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** GET către API, de pe server. `cookie` se trimite mai departe doar pentru paginile de cont/admin. */
export async function apiGet<T>(path: string, cookie?: string | null): Promise<T> {
  const res = await fetch(`${API_INTERNAL}${path}`, {
    headers: cookie ? { cookie } : {},
    signal: AbortSignal.timeout(5000),
  }).catch((err: unknown) => {
    throw new ApiError(503, `API-ul nu răspunde (${String(err)})`);
  });
  if (!res.ok) throw new ApiError(res.status, `API ${res.status} pentru ${path}`);
  return (await res.json()) as T;
}

export async function getArticles(): Promise<ArticleSummary[]> {
  return (await apiGet<{ items: ArticleSummary[] }>('/api/articles')).items;
}

export async function getByCategory(list?: ArticleSummary[]): Promise<Record<CategoryKey, ArticleSummary[]>> {
  const articles = list ?? (await getArticles());
  const groups = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, [] as ArticleSummary[]])) as Record<CategoryKey, ArticleSummary[]>;
  for (const a of articles) groups[a.category]?.push(a);
  return groups;
}

/** null = articolul nu există sau nu e publicat (pagina răspunde 404). */
export async function getArticle(slug: string): Promise<ArticleFull | null> {
  try {
    return await apiGet<ArticleFull>(`/api/articles/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export const categoryOf = (a: { category: CategoryKey }) => CATEGORIES[a.category];
export const subjectOf = (a: { subject?: SubjectKey | null }) => (a.subject ? SUBJECTS[a.subject] ?? null : null);
export const urlOf = (a: { slug: string }) => `/articole/${a.slug}`;
