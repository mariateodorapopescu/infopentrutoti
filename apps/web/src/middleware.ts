/**
 * Middleware-ul Astro rulează pe server înaintea fiecărei pagini.
 * Aici protejăm zonele private:
 *   /cont          → doar utilizatori conectați
 *   /admin/...     → doar administratori
 * Verificarea reală o face API-ul (GET /api/auth/me cu cookie-ul primit). Pagina nici nu se
 * generează pentru cine nu are voie, deci nu „scapă” date în HTML.
 * Atenție: protecția din pagini e doar pentru confort; API-ul verifică din nou fiecare cerere.
 */
import { defineMiddleware } from 'astro:middleware';
import { API_INTERNAL } from '@/lib/articles';

const PRIVATE = /^\/(cont|admin)(\/|$)/;
const PUBLIC_ACCOUNT_PAGES = new Set(['/cont/autentificare', '/cont/inregistrare', '/cont/am-uitat-parola', '/cont/resetare-parola']);

export const onRequest = defineMiddleware(async (ctx, next) => {
  ctx.locals.user = null;
  ctx.locals.cookie = null;
  if (ctx.isPrerendered || !PRIVATE.test(ctx.url.pathname)) return next();

  const cookie = ctx.request.headers.get('cookie');
  ctx.locals.cookie = cookie;
  if (cookie) {
    try {
      const res = await fetch(`${API_INTERNAL}/api/auth/me`, { headers: { cookie }, signal: AbortSignal.timeout(4000) });
      if (res.ok) ctx.locals.user = ((await res.json()) as { user: App.Locals['user'] }).user;
    } catch {
      // API indisponibil: tratăm ca neconectat (paginile de cont afișează formularul)
    }
  }

  const path = ctx.url.pathname;
  if (PUBLIC_ACCOUNT_PAGES.has(path)) return next();
  if (!ctx.locals.user) return ctx.redirect(`/cont/autentificare?next=${encodeURIComponent(path + ctx.url.search)}`);
  // un utilizator obișnuit nu află nici măcar că /admin există
  if (path.startsWith('/admin') && ctx.locals.user.role !== 'admin') return ctx.rewrite('/404');

  const res = await next();
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});
