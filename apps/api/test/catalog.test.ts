/**
 * Verifică automat că lista de articole din API e identică cu fișierele .md din site.
 * Dacă adaugi un articol nou și uiți să-l treci în src/catalog.ts, testul (și CI-ul) pică.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ARTICLE_SLUGS, POLLS } from '../src/catalog.js';

const dir = fileURLToPath(new URL('../../web/src/content/articole/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.md'));

describe('catalog', () => {
  it('conține exact articolele din apps/web', () => {
    expect([...ARTICLE_SLUGS].sort()).toEqual(files.map((f) => f.replace(/\.md$/, '')).sort());
  });

  it('conține exact sondajele din articole', () => {
    const fromContent: Record<string, string[]> = {};
    for (const f of files) {
      const text = readFileSync(dir + f, 'utf8');
      const block = text.match(/^poll:\n([\s\S]*?)\n---/m)?.[1];
      if (!block) continue;
      const id = block.match(/^\s+id:\s*(\S+)/m)![1]!;
      fromContent[id] = [...block.matchAll(/-\s+id:\s*(\S+)/g)].map((m) => m[1]!);
    }
    expect(Object.fromEntries(Object.entries(POLLS).map(([k, v]) => [k, [...v]]))).toEqual(fromContent);
  });
});
