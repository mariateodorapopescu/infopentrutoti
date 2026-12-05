/**
 * Markdown → HTML, la salvarea articolului (nu la fiecare afișare: e mai rapid și mai sigur).
 *
 * Trei straturi de siguranță, pentru că textul vine din panoul de administrare:
 *  1. markdown-it cu `html: false`: HTML-ul scris de mână în Markdown e afișat ca text, nu executat.
 *  2. markdown-it refuză singur link-uri periculoase (javascript:, vbscript:, data:).
 *  3. sanitize-html trece rezultatul printr-o listă albă de etichete și atribute
 *     („apărare în adâncime”: dacă una din primele două ar avea o scăpare, a treia o prinde).
 *
 * Blocurile de cod sunt colorate cu Shiki (aceeași temă „vesper” ca înainte, în Astro).
 */
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { createHighlighter, type Highlighter } from 'shiki';
import type { TocItem } from '../db/schema.js';

const LANGS = ['cpp', 'c', 'bash', 'powershell', 'javascript', 'python', 'html', 'css', 'json'] as const;
let highlighter: Highlighter | null = null;

/** Încarcă Shiki o singură dată (durează ~0,3 s), la pornire. */
export async function initMarkdown() {
  highlighter ??= await createHighlighter({ themes: ['vesper'], langs: [...LANGS] });
}

/** Ca github-slugger (folosit de Astro): „Ce este un algoritm?” → „ce-este-un-algoritm” */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
}

/** Pentru căutare: fără diacritice, litere mici („Funcții” și „functii” se găsesc la fel). */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function makeMd() {
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: false,
    highlight(code, lang) {
      const l = (LANGS as readonly string[]).includes(lang) ? lang : 'text';
      if (!highlighter) return '';
      return highlighter.codeToHtml(code, { lang: l, theme: 'vesper' });
    },
  });
  // link-urile externe se deschid în tab nou, fără acces la pagina noastră (rel=noopener)
  const defaultLink = md.renderer.rules.link_open ?? ((t, i, o, _e, self) => self.renderToken(t, i, o));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = String(tokens[idx]!.attrGet('href') ?? '');
    if (/^https?:\/\//.test(href)) {
      tokens[idx]!.attrSet('target', '_blank');
      tokens[idx]!.attrSet('rel', 'noopener noreferrer');
    }
    return defaultLink(tokens, idx, options, env, self);
  };
  // imaginile din text: încărcare leneșă (nu blochează afișarea paginii)
  const defaultImage = md.renderer.rules.image!;
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    tokens[idx]!.attrSet('loading', 'lazy');
    tokens[idx]!.attrSet('decoding', 'async');
    return defaultImage(tokens, idx, options, env, self);
  };
  return md;
}
const md = makeMd();

const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: [
    'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'blockquote', 'ul', 'ol', 'li', 'strong', 'em', 's', 'del',
    'a', 'code', 'pre', 'span', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'loading', 'decoding'],
    h2: ['id'], h3: ['id'], h4: ['id'],
    pre: ['class', 'style', 'tabindex'],
    code: ['class'],
    span: ['class', 'style'],
    th: ['style'], td: ['style'],
    ol: ['start'],
  },
  // Shiki colorează cu style="color:#..."; permitem DOAR culori și stiluri de font
  allowedStyles: {
    '*': {
      color: [/^#[0-9a-f]{3,8}$/i],
      'background-color': [/^#[0-9a-f]{3,8}$/i],
      'font-style': [/^italic$/],
      'font-weight': [/^\d{3}$|^bold$/],
      'text-decoration': [/^underline$/],
      'text-align': [/^(left|right|center)$/],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
};

export interface Rendered { html: string; toc: TocItem[]; minutes: number }

export function renderMarkdown(source: string): Rendered {
  const env = {};
  const tokens = md.parse(source, env);
  // id-uri pentru titluri (pentru cuprins și link-uri directe #sectiune), fără dubluri
  const seen = new Map<string, number>();
  const toc: TocItem[] = [];
  tokens.forEach((t, i) => {
    if (t.type !== 'heading_open') return;
    const text = tokens[i + 1]?.children?.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('') ?? '';
    let id = slugify(text) || 'sectiune';
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (n) id = `${id}-${n}`;
    t.attrSet('id', id);
    if (t.tag === 'h2') toc.push({ slug: id, text });
  });
  const html = sanitizeHtml(md.renderer.render(tokens, md.options, env), SANITIZE);
  return { html, toc, minutes: readingMinutes(source) };
}

/** Timp estimat de citire: ~200 de cuvinte pe minut (media pentru texte tehnice). */
export function readingMinutes(markdown: string): number {
  const words = markdown.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
