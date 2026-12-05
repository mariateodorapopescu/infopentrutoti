// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import svelte from '@astrojs/svelte';

// `site` = adresa publică a site-ului. O folosesc sitemap-ul și link-urile canonice (SEO).
const SITE = process.env.PUBLIC_SITE_URL ?? 'http://localhost:8090';
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:8787';

export default defineConfig({
  site: SITE,
  // „server” = paginile se construiesc la fiecare cerere (SSR), din datele API-ului.
  // Așa, ce publici sau retragi din /admin apare imediat, fără un nou build.
  // Paginile care nu depind de date (despre, contact, 404) rămân statice: `export const prerender = true`.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [svelte()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  // Protecția CSRF a lui Astro (verifică Origin la formulare). API-ul are propria verificare.
  security: { checkOrigin: true },
  vite: {
    // în dezvoltare (npm run dev), /api și /uploads ajung la API-ul de pe portul 8787,
    // exact cum face nginx în Docker: browserul vede un singur domeniu, deci cookie-urile merg simplu
    server: {
      proxy: {
        '/api': { target: API, changeOrigin: false },
        '/uploads': { target: API, changeOrigin: false },
      },
    },
  },
});
