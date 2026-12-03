// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import sitemap from '@astrojs/sitemap';

// `site` = adresa publică a site-ului. O folosesc sitemap-ul și link-urile canonice (SEO).
const SITE = process.env.PUBLIC_SITE_URL ?? 'https://glowing-unicorn-9943e6.netlify.app';

export default defineConfig({
  site: SITE,
  // „static” = Astro generează HTML la build. Site-ul rămâne rapid și poate fi
  // pus pe Netlify gratuit; partea dinamică (vizualizări, voturi, contact) vine din API.
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [svelte(), sitemap()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  markdown: {
    // Shiki colorează codul la build (zero JavaScript în browser)
    shikiConfig: { theme: 'vesper', wrap: false },
  },
});
