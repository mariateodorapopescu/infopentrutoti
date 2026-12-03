<!--
  „Cele mai citite”, calculate din vizualizările salvate de API.
  Fără API sau fără date, componenta nu afișează nimic (nu lăsăm o secțiune goală).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { api, type PopularItem } from '@/lib/api';

  let { titles }: { titles: Record<string, { title: string; url: string }> } = $props();
  let items = $state<PopularItem[]>([]);

  onMount(async () => {
    const res = await api.popular(5);
    items = (res?.items ?? []).filter((i) => titles[i.slug] && i.views > 0);
  });
</script>

{#if items.length}
  <div class="pop">
    <p class="eyebrow">Cele mai citite acum</p>
    <ol>
      {#each items as it, i (it.slug)}
        <li style={`--d:${i * 90}ms`}>
          <a href={titles[it.slug].url}>
            <span class="n">0{i + 1}</span>
            <span class="t">{titles[it.slug].title}</span>
            <span class="v">{it.views} {it.views === 1 ? 'citire' : 'citiri'}</span>
          </a>
        </li>
      {/each}
    </ol>
  </div>
{/if}

<style>
  .pop { margin-top: 4rem; }
  ol { list-style: none; padding: 0; margin-top: 1rem; border-top: 1px solid var(--ink-3); }
  li { animation: in 0.8s var(--ease-out) both; animation-delay: var(--d); }
  @keyframes in { from { opacity: 0; transform: translateY(20px); } }
  a { display: grid; grid-template-columns: 3rem 1fr auto; gap: 1rem; align-items: baseline; padding: 1.2rem 0; border-bottom: 1px solid var(--ink-3); text-decoration: none; transition: padding 0.5s var(--ease-out), color 0.2s; }
  a:hover { padding-left: 0.8rem; color: var(--volt); }
  .n { font: 600 var(--step--1) var(--font-mono); color: var(--muted); }
  .t { font: 700 var(--step-1) var(--font-display); }
  .v { font: 600 var(--step--1) var(--font-mono); color: var(--muted); }
</style>
