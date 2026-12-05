/**
 * Clientul pentru API, folosit în browser (componentele Svelte).
 * Site-ul și API-ul sunt pe același domeniu (nginx în Docker, proxy-ul Vite în dezvoltare),
 * deci adresele sunt relative („/api/...”) și cookie-ul de sesiune pleacă automat.
 *
 * Funcțiile de statistici sunt „tolerante”: dacă API-ul nu răspunde întorc `null`, iar
 * interfața ascunde elegant funcția respectivă. Cele de cont întorc mesajul de eroare al serverului.
 */
export const apiEnabled = true;

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(path, {
      ...init,
      signal: AbortSignal.timeout(5000),
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

/** Cerere care întoarce fie datele, fie mesajul de eroare (în română) trimis de API. */
export async function call<T = unknown>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  try {
    const isForm = body instanceof FormData;
    const res = await fetch(path, {
      method,
      headers: body === undefined || isForm ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (res.ok) return { ok: true, data };
    const error =
      res.status === 429 ? 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.' : data.error ?? 'Ceva n-a mers. Încearcă din nou.';
    return { ok: false, status: res.status, error };
  } catch {
    return { ok: false, status: 0, error: 'Serverul nu răspunde. Verifică conexiunea la internet.' };
  }
}

export interface ArticleStats { slug: string; views: number; helpful: number; notHelpful: number }
export interface PollResult { pollId: string; counts: Record<string, number>; total: number; voted?: string | null }
export interface PopularItem { slug: string; views: number }

const enc = encodeURIComponent;

export const api = {
  stats: (slug: string) => request<ArticleStats>(`/api/articles/${enc(slug)}/stats`),
  view: (slug: string) => request<ArticleStats>(`/api/articles/${enc(slug)}/view`, { method: 'POST' }),
  feedback: (slug: string, helpful: boolean) =>
    request<ArticleStats>(`/api/articles/${enc(slug)}/feedback`, { method: 'POST', body: JSON.stringify({ helpful }) }),
  popular: (limit = 4) => request<{ items: PopularItem[] }>(`/api/articles/popular?limit=${limit}`),
  poll: (id: string) => request<PollResult>(`/api/polls/${enc(id)}`),
  vote: (id: string, option: string) => request<PollResult>(`/api/polls/${enc(id)}/vote`, { method: 'POST', body: JSON.stringify({ option }) }),
  contact: async (body: { name: string; email: string; message: string; website?: string }) => {
    const r = await call('POST', '/api/contact', body);
    if (r.ok) return { ok: true as const };
    return { ok: false as const, error: r.status === 429 ? ('rate' as const) : r.status === 0 ? ('offline' as const) : ('invalid' as const) };
  },
};

/** După conectare ne întoarcem pe pagina de unde a venit utilizatorul, dar NUMAI pe site-ul nostru. */
export function safeNext(raw: string | null | undefined, fallback = '/cont') {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}
