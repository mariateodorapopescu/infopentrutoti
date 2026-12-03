/**
 * Clientul pentru API (apps/api). Toate funcțiile sunt „tolerante”:
 * dacă API-ul nu e configurat sau nu răspunde, întorc `null`, iar interfața
 * ascunde elegant funcția respectivă. Site-ul nu se strică niciodată din cauza backend-ului.
 */
// PUBLIC_API_URL poate fi o adresă completă (https://api.exemplu.ro) sau „/” când
// site-ul și API-ul stau pe același domeniu (ca în docker-compose, prin nginx).
const RAW = import.meta.env.PUBLIC_API_URL ?? '';
const BASE = RAW.replace(/\/$/, '');

export const apiEnabled = RAW.length > 0;

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!apiEnabled) return null;
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export interface ArticleStats { slug: string; views: number; helpful: number; notHelpful: number }
export interface PollResult { pollId: string; counts: Record<string, number>; total: number; voted?: string | null }
export interface PopularItem { slug: string; views: number }

export const api = {
  stats: (slug: string) => request<ArticleStats>(`/api/articles/${encodeURIComponent(slug)}/stats`),
  view: (slug: string) => request<ArticleStats>(`/api/articles/${encodeURIComponent(slug)}/view`, { method: 'POST' }),
  feedback: (slug: string, helpful: boolean) =>
    request<ArticleStats>(`/api/articles/${encodeURIComponent(slug)}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ helpful }),
    }),
  popular: (limit = 4) => request<{ items: PopularItem[] }>(`/api/articles/popular?limit=${limit}`),
  poll: (id: string) => request<PollResult>(`/api/polls/${encodeURIComponent(id)}`),
  vote: (id: string, option: string) =>
    request<PollResult>(`/api/polls/${encodeURIComponent(id)}/vote`, {
      method: 'POST',
      body: JSON.stringify({ option }),
    }),
  contact: async (body: { name: string; email: string; message: string; website?: string }) => {
    if (!apiEnabled) return { ok: false as const, error: 'offline' as const };
    try {
      const res = await fetch(`${BASE}/api/contact`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 429) return { ok: false as const, error: 'rate' as const };
      if (!res.ok) return { ok: false as const, error: 'invalid' as const };
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: 'offline' as const };
    }
  },
};
