<!-- Laborator: rulează o buclă for / while / do-while și arată valorile + codul C++ generat. -->
<script lang="ts">
  let type = $state<'for' | 'while' | 'do'>('for');
  let start = $state(1);
  let end = $state(10);
  let step = $state(1);
  let runId = $state(0);

  const MAX = 200; // protecție: nu lăsăm bucle infinite să blocheze pagina

  const result = $derived.by(() => {
    runId; // re-rulăm când se apasă butonul
    const s = Math.trunc(Number(start)), e = Math.trunc(Number(end)), p = Math.trunc(Number(step));
    if (p === 0) return { values: [] as number[], note: 'Pasul 0 ar face o buclă infinită! Alege alt pas.' };
    const cond = (i: number) => (p > 0 ? i <= e : i >= e);
    const values: number[] = [];
    let i = s;
    if (type === 'do') {
      do { values.push(i); i += p; } while (cond(i) && values.length < MAX);
    } else {
      while (cond(i) && values.length < MAX) { values.push(i); i += p; }
    }
    let note = '';
    if (values.length >= MAX) note = `Am oprit afișarea după ${MAX} pași.`;
    else if (type === 'do' && !cond(s)) note = 'Condiția era falsă de la început, dar do-while a executat corpul o dată!';
    else if (values.length === 0) note = 'Condiția e falsă de la început, deci corpul nu se execută niciodată.';
    return { values, note };
  });

  const code = $derived.by(() => {
    const cmp = Number(step) > 0 ? '<=' : '>=';
    const inc = Number(step) === 1 ? 'i++' : Number(step) === -1 ? 'i--' : `i = i + ${step}`;
    if (type === 'for') return `for (int i = ${start}; i ${cmp} ${end}; ${inc}) {\n    cout << i << " ";\n}`;
    if (type === 'while') return `int i = ${start};\nwhile (i ${cmp} ${end}) {\n    cout << i << " ";\n    ${inc};\n}`;
    return `int i = ${start};\ndo {\n    cout << i << " ";\n    ${inc};\n} while (i ${cmp} ${end});`;
  });
</script>

<div class="lab">
  <div class="lab__btns" role="group" aria-label="Tipul buclei">
    <button type="button" class="lab__btn" aria-pressed={type === 'for'} onclick={() => (type = 'for')}>for</button>
    <button type="button" class="lab__btn" aria-pressed={type === 'while'} onclick={() => (type = 'while')}>while</button>
    <button type="button" class="lab__btn" aria-pressed={type === 'do'} onclick={() => (type = 'do')}>do-while</button>
  </div>
  <div class="lab__row">
    <label>Valoare inițială <input type="number" bind:value={start} style="width:8rem" /></label>
    <label>Valoare finală <input type="number" bind:value={end} style="width:8rem" /></label>
    <label>Pas <input type="number" bind:value={step} style="width:6rem" /></label>
    <button type="button" class="lab__btn lab__btn--primary" onclick={() => runId++}>▶ Rulează din nou</button>
  </div>
  <div class="lab__grid2">
    <pre class="lab__code" aria-label="Codul C++">{code}</pre>
    <div class="lab__out" aria-live="polite">
      <p class="muted">Ieșire ({result.values.length} valori):</p>
      {#key `${runId}-${type}-${start}-${end}-${step}`}
        <div class="lab__chips" style="margin-top:.6rem">
          {#each result.values as v, i}<span style={`animation-delay:${Math.min(i, 40) * 35}ms`}>{v}</span>{/each}
        </div>
      {/key}
      {#if result.note}<p class="muted" style="margin-top:.8rem">💡 {result.note}</p>{/if}
    </div>
  </div>
</div>
