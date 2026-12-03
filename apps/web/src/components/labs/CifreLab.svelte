<!-- Laborator: suma cifrelor, numărul de cifre, oglinditul și palindromul, cu pașii afișați. -->
<script lang="ts">
  let input = $state('732848');
  let mode = $state<'suma' | 'nr' | 'ogl' | 'pal'>('suma');

  const n = $derived(Number.parseInt(input, 10));
  const valid = $derived(/^\d{1,15}$/.test(input.trim()));

  type Step = { n: number; c: number; acc: string };

  // aceeași logică ca în pseudocod: c = n % 10, n = n / 10 (împărțire întreagă)
  const run = $derived.by(() => {
    if (!valid) return null;
    let x = n;
    const steps: Step[] = [];
    let s = 0, nr = 0, inv = 0;
    if (x === 0) nr = 1;
    while (x !== 0) {
      const c = x % 10;
      s += c; nr += 1; inv = inv * 10 + c;
      steps.push({
        n: x, c,
        acc: mode === 'suma' ? `s = ${s - c} + ${c} = ${s}` : mode === 'nr' ? `nr = ${nr}` : `inv = ${(inv - c) / 10} · 10 + ${c} = ${inv}`,
      });
      x = Math.floor(x / 10);
    }
    return { s, nr, inv, pal: inv === n, steps };
  });

  const modes = [
    { id: 'suma', label: '🧮 Suma cifrelor' },
    { id: 'nr', label: '🔢 Numărul cifrelor' },
    { id: 'ogl', label: '🪞 Oglinditul' },
    { id: 'pal', label: '🎯 Palindrom?' },
  ] as const;
</script>

<div class="lab">
  <div class="lab__row">
    <label>Număr natural (max. 15 cifre)
      <input inputmode="numeric" bind:value={input} aria-invalid={!valid} />
    </label>
  </div>
  <div class="lab__btns" role="group" aria-label="Algoritm">
    {#each modes as m}
      <button type="button" class="lab__btn" aria-pressed={mode === m.id} onclick={() => (mode = m.id)}>{m.label}</button>
    {/each}
  </div>

  <div class="lab__out" aria-live="polite">
    {#if !run}
      <p class="muted">Introdu un număr natural, fără semn și fără zecimale.</p>
    {:else}
      <p class="big">
        {#if mode === 'suma'}Suma = {run.s}
        {:else if mode === 'nr'}{run.nr} {run.nr === 1 ? 'cifră' : 'cifre'}
        {:else if mode === 'ogl'}Oglinditul = {run.inv}
        {:else}{run.pal ? 'Da, e palindrom!' : 'Nu e palindrom'}{/if}
      </p>
      {#if mode === 'pal'}
        <p class="muted">{n} {run.pal ? '==' : '≠'} {run.inv} (oglinditul)</p>
      {:else}
        {#key `${input}-${mode}`}
          <ol class="lab__steps">
            {#each run.steps as st, i}
              <li style={`animation-delay:${i * 70}ms`}><b>{i + 1}</b> n={st.n}, c={st.c} → {st.acc}</li>
            {/each}
          </ol>
        {/key}
      {/if}
    {/if}
  </div>
</div>
