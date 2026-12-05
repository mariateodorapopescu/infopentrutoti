/**
 * Ajutoare pentru secțiunea Facultate: laboratoarele grupate pe materii.
 * Numărul laboratorului este „ordinea în categorie” (position) din /admin.
 */
import { SUBJECT_KEYS, type SubjectKey } from '@/data/site';
import type { ArticleSummary } from '@/lib/articles';

export function labsBySubject(articles: ArticleSummary[]): Record<SubjectKey, ArticleSummary[]> {
  const groups = Object.fromEntries(SUBJECT_KEYS.map((k) => [k, [] as ArticleSummary[]])) as Record<SubjectKey, ArticleSummary[]>;
  for (const a of articles) if (a.category === 'facultate' && a.subject) groups[a.subject]?.push(a);
  return groups;
}

/** „Laboratorul 8 USO: Git și GitHub” → „Git și GitHub” (în listă, numărul și materia se văd separat). */
export const shortLabTitle = (title: string) => title.replace(/^Laboratorul\s+\d+\s+[A-ZĂÂÎȘȚ]+\s*:\s*/i, '').replace(/^./, (c) => c.toUpperCase());

/** 8 → „08” */
export const labNumber = (a: { position: number }) => (a.position < 99 ? String(a.position).padStart(2, '0') : '··');

/** forma corectă în română: 1 laborator, 2 laboratoare, 20 de laboratoare */
export function labsCount(n: number) {
  if (n === 1) return '1 laborator';
  const de = n > 0 && (n % 100 === 0 || n % 100 >= 20);
  return `${n} ${de ? 'de ' : ''}laboratoare`;
}
