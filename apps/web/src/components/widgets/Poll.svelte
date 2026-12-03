<!--
  Sondaj (ex: Android vs iOS). Voturile se salvează în PostgreSQL prin API.
  Serverul împiedică votul dublu (amprentă anonimă, hash-uită), iar aici ținem minte
  local alegerea, ca să afișăm direct rezultatele la revenire.
  Dacă API-ul nu e disponibil, sondajul merge „local”: îți arată doar alegerea ta.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { api, type PollResult } from '@/lib/api';

  interface Poll { id: string; question: string; options: { id: string; label: string }[] }
  let { poll }: { poll: Poll } = $props();

  let result = $state<PollResult | null>(null);
  let mine = $state<string | null>(null);
  let offline = $state(false);
  let busy = $state(false);
  const key = `ipt:poll:${poll.id}`;

  onMount(async () => {
    try { mine = localStorage.getItem(key); } catch { /* ignorăm */ }
    result = await api.poll(poll.id);
    offline = result === null;
    if (result?.voted) mine = result.voted;
  });

  async function vote(option: string) {
    if (mine || busy) return;
    busy = true;
    const res = await api.vote(poll.id, option);
    busy = false;
    if (res) result = res;
    mine = option;
    try { localStorage.setItem(key, option); } catch { /* ignorăm */ }
  }

  const pct = (id: string) => {
    if (!result || result.total === 0) return 0;
    return Math.round(((result.counts[id] ?? 0) / result.total) * 100);
  };
</script>

<div class="poll">
  <p class="eyebrow">Sondaj</p>
  <h2 class="poll__q">{poll.question}</h2>

  <div class="poll__opts">
    {#each poll.options as o (o.id)}
      {@const p = pct(o.id)}
      <button
        type="button"
        class="opt"
        class:is-mine={mine === o.id}
        class:is-done={!!mine}
        disabled={!!mine || busy}
        aria-pressed={mine === o.id}
        onclick={() => vote(o.id)}
      >
        {#if mine && !offline}<span class="opt__bar" style={`width:${p}%`}></span>{/if}
        <span class="opt__label">{o.label}{mine === o.id ? ' ✓' : ''}</span>
        {#if mine && !offline}<span class="opt__pct">{p}%</span>{/if}
      </button>
    {/each}
  </div>

  <p class="poll__foot" role="status">
    {#if mine && !offline && result}
      {result.total} {result.total === 1 ? 'vot' : 'voturi'} în total. Mulțumesc!
    {:else if mine && offline}
      Ai ales {poll.options.find((o) => o.id === mine)?.label}. (Rezultatele apar când serverul e online.)
    {:else}
      Alege o variantă ca să vezi ce au votat ceilalți.
    {/if}
  </p>
</div>

<style>
  .poll { padding: clamp(1.5rem, 4vw, 3rem); border-radius: 2rem; background: var(--ink-2); border: 1px solid var(--ink-3); }
  .poll__q { font-size: var(--step-3); text-transform: uppercase; margin: 0.5rem 0 1.8rem; }
  .poll__opts { display: grid; gap: 0.8rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
  .opt { position: relative; overflow: hidden; display: flex; justify-content: space-between; align-items: center; padding: 1.3rem 1.5rem; border-radius: 1.2rem; border: 1px solid var(--ink-3); background: var(--ink); text-align: left; transition: border-color 0.2s, transform 0.4s var(--ease-out); }
  .opt:not(:disabled):hover { border-color: var(--cat); transform: translateY(-3px) rotate(-0.6deg); }
  .opt.is-mine { border-color: var(--cat); }
  .opt:disabled { cursor: default; }
  .opt__bar { position: absolute; inset: 0 auto 0 0; background: color-mix(in oklab, var(--cat) 22%, transparent); transition: width 1.2s var(--ease-out); }
  .opt__label, .opt__pct { position: relative; font: 800 var(--step-1) var(--font-display); }
  .opt__pct { font-family: var(--font-mono); }
  .poll__foot { margin-top: 1.2rem; color: var(--muted); font-size: var(--step--1); }
</style>
