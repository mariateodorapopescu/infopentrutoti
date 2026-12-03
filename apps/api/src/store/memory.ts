/**
 * Implementare în memorie a Store-ului: pentru teste și pentru dezvoltare fără bază de date.
 * Datele dispar la repornire, deci NU se folosește în producție (env.ts interzice asta).
 */
import { emptyCounts, type ArticleStats, type ContactMessage, type PollResult, type Store } from './types.js';

export function createMemoryStore(): Store & { contacts: ContactMessage[] } {
  const views = new Map<string, number>();
  const feedback = new Map<string, Map<string, boolean>>(); // slug -> (vizitator -> util?)
  const votes = new Map<string, Map<string, string>>(); // sondaj -> (vizitator -> opțiune)
  const contacts: ContactMessage[] = [];

  const stats = (slug: string): ArticleStats => {
    const fb = [...(feedback.get(slug)?.values() ?? [])];
    return { slug, views: views.get(slug) ?? 0, helpful: fb.filter(Boolean).length, notHelpful: fb.filter((x) => !x).length };
  };

  const poll = (pollId: string, options: readonly string[], visitor?: string): PollResult => {
    const counts = emptyCounts(options);
    const byVisitor = votes.get(pollId) ?? new Map<string, string>();
    for (const option of byVisitor.values()) counts[option] = (counts[option] ?? 0) + 1;
    return { pollId, counts, total: byVisitor.size, voted: visitor ? byVisitor.get(visitor) ?? null : null };
  };

  return {
    contacts,
    async addView(slug) {
      views.set(slug, (views.get(slug) ?? 0) + 1);
      return stats(slug);
    },
    async getStats(slug) {
      return stats(slug);
    },
    async addFeedback(slug, visitor, helpful) {
      const map = feedback.get(slug) ?? new Map<string, boolean>();
      feedback.set(slug, map);
      if (map.has(visitor)) return { accepted: false, stats: stats(slug) };
      map.set(visitor, helpful);
      return { accepted: true, stats: stats(slug) };
    },
    async popular(limit) {
      return [...views.entries()]
        .map(([slug, v]) => ({ slug, views: v }))
        .sort((a, b) => b.views - a.views || a.slug.localeCompare(b.slug))
        .slice(0, limit);
    },
    async getPoll(pollId, options, visitor) {
      return poll(pollId, options, visitor);
    },
    async vote(pollId, options, option, visitor) {
      const map = votes.get(pollId) ?? new Map<string, string>();
      votes.set(pollId, map);
      if (map.has(visitor)) return { accepted: false, result: poll(pollId, options, visitor) };
      map.set(visitor, option);
      return { accepted: true, result: poll(pollId, options, visitor) };
    },
    async saveContact(msg) {
      contacts.push(msg);
    },
    async ping() {
      return true;
    },
    async close() {},
  };
}
