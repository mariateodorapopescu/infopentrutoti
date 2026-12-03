// Content Collections = felul în care Astro tratează conținutul ca pe o „bază de date” tipizată.
// Fiecare articol e un fișier Markdown în src/content/articole/. Antetul (frontmatter-ul)
// e validat cu Zod: dacă uiți un câmp obligatoriu sau scrii greșit o categorie,
// build-ul se oprește cu o eroare clară, în loc să publici o pagină stricată.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORY_KEYS } from './data/site';

const LABS = ['cifre', 'operatori', 'bucle', 'transformator', 'matematica', 'fisiere', 'primele-n'] as const;

const articole = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articole' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().max(220),
      category: z.enum(CATEGORY_KEYS),
      emoji: z.string().default('✨'),
      /** ordinea în cadrul categoriei */
      order: z.number().int().default(99),
      /** numele vechii pagini .html, pentru redirect 301 (nu pierdem link-urile vechi) */
      legacy: z.string().optional(),
      featured: z.boolean().default(false),
      /** laboratorul interactiv afișat la finalul articolului (o componentă Svelte) */
      lab: z.enum(LABS).optional(),
      /** sondaj (ex: Android vs iOS) — voturile se salvează în PostgreSQL prin API */
      poll: z
        .object({
          id: z.string().regex(/^[a-z0-9-]+$/),
          question: z.string(),
          options: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string() })).min(2),
        })
        .optional(),
      /** galerie pas cu pas, afișată ca scroll orizontal imersiv */
      steps: z
        .array(z.object({ title: z.string(), text: z.string(), image: image() }))
        .optional(),
      cover: image().optional(),
    }),
});

export const collections = { articole };
