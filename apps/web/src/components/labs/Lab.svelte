<!--
  Alege laboratorul potrivit articolului. Fiecare laborator e încărcat separat
  (import dinamic), așa că o pagină descarcă doar codul de care are nevoie.
-->
<script lang="ts">
  import type { Component } from 'svelte';

  let { kind }: { kind: string } = $props();

  const loaders: Record<string, () => Promise<{ default: Component }>> = {
    cifre: () => import('./CifreLab.svelte'),
    operatori: () => import('./OperatoriLab.svelte'),
    bucle: () => import('./BucleLab.svelte'),
    transformator: () => import('./TransformatorLab.svelte'),
    matematica: () => import('./MatematicaLab.svelte'),
    fisiere: () => import('./FisiereLab.svelte'),
    'primele-n': () => import('./PrimeleNLab.svelte'),
    chmod: () => import('./ChmodLab.svelte'),
  };
</script>

{#await loaders[kind]?.()}
  <div class="lab"><p class="muted">Se încarcă laboratorul…</p></div>
{:then mod}
  {#if mod}
    <mod.default />
  {/if}
{:catch}
  <div class="lab"><p>Laboratorul nu a putut fi încărcat. Reîncarcă pagina.</p></div>
{/await}
