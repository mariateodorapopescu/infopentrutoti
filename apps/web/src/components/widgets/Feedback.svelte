<!--
  „A fost util?” + numărul de vizualizări.
  Vorbește cu API-ul; dacă API-ul nu e disponibil, componenta nu afișează nimic.
  Svelte 5: $state = variabilă reactivă (interfața se actualizează singură când o schimbi).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { api, apiEnabled, type ArticleStats } from '@/lib/api';

  let { slug }: { slug: string } = $props();

  let stats = $state<ArticleStats | null>(null);
  let voted = $state<'da' | 'nu' | null>(null);
  let busy = $state(false);
  const key = `ipt:fb:${slug}`;

  onMount(async () => {
    if (!apiEnabled) return;
    try { voted = (localStorage.getItem(key) as 'da' | 'nu' | null) ?? null; } catch { /* modul privat */ }
    // numărăm o vizualizare o singură dată pe sesiune (sessionStorage), nu la fiecare refresh
    let counted = false;
    try { counted = sessionStorage.getItem(`ipt:v:${slug}`) === '1'; } catch { /* ignorăm */ }
    stats = counted ? await api.stats(slug) : await api.view(slug);
    if (!counted && stats) { try { sessionStorage.setItem(`ipt:v:${slug}`, '1'); } catch { /* ignorăm */ } }
  });

  async function send(helpful: boolean) {
    if (voted || busy) return;
    busy = true;
    const res = await api.feedback(slug, helpful);
    busy = false;
    if (res) {
      stats = res;
      voted = helpful ? 'da' : 'nu';
      try { localStorage.setItem(key, voted); } catch { /* ignorăm */ }
    }
  }

  const fmt = (n: number) => new Intl.NumberFormat('ro-RO').format(n);
</script>

{#if stats}
  <aside class="fb" aria-label="Părerea ta despre articol">
    <p class="fb__views">{fmt(stats.views)} {stats.views === 1 ? 'vizualizare' : 'vizualizări'}</p>
    {#if voted}
      <p class="fb__thanks" role="status">Mulțumesc pentru feedback! {voted === 'da' ? 'Mă bucur că te-a ajutat.' : 'O să-l îmbunătățesc.'}</p>
    {:else}
      <p class="fb__q" id="fb-q">Ți-a fost util articolul?</p>
      <div class="fb__btns" role="group" aria-labelledby="fb-q">
        <button type="button" onclick={() => send(true)} disabled={busy}>Da</button>
        <button type="button" onclick={() => send(false)} disabled={busy}>Nu prea</button>
      </div>
    {/if}
    {#if stats.helpful + stats.notHelpful > 0}
      <p class="fb__score">{Math.round((stats.helpful / (stats.helpful + stats.notHelpful)) * 100)}% dintre cititori l-au găsit util</p>
    {/if}
  </aside>
{/if}

<style>
  .fb { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem 1.5rem; padding: 1.4rem 1.6rem; border-radius: var(--radius); border: 1px solid var(--ink-3); background: var(--ink-2); }
  .fb__views, .fb__score { font: 600 var(--step--1) var(--font-mono); color: var(--muted); }
  .fb__q { font-weight: 800; margin-left: auto; }
  .fb__btns { display: flex; gap: 0.5rem; }
  button { padding: 0.6rem 1.1rem; border-radius: 99px; border: 1px solid var(--ink-3); background: var(--ink); font-weight: 700; transition: border-color 0.2s, transform 0.3s var(--ease-out); }
  button:hover:not(:disabled) { border-color: var(--cat); transform: translateY(-2px); }
  .fb__thanks { margin-left: auto; font-weight: 700; color: var(--cat); }
  .fb__score { width: 100%; }
</style>
