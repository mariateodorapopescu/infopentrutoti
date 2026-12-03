<!-- Laborator: scrii părțile unei bucle, iar laboratorul o rescrie ca for, while și do-while echivalente. -->
<script lang="ts">
  let init = $state('i = 1');
  let cond = $state('i <= 10');
  let incr = $state('i++');
  let body = $state('cout << i << " ";');
  let target = $state<'for' | 'while' | 'do'>('while');

  const ind = (s: string) => s.split('\n').map((l) => `    ${l}`).join('\n');

  const forms = $derived({
    for: `for (${init}; ${cond}; ${incr}) {\n${ind(body)}\n}`,
    while: `${init};\nwhile (${cond}) {\n${ind(body)}\n    ${incr};\n}`,
    // do-while are nevoie de un test în plus, pentru că altfel s-ar executa o dată chiar dacă condiția e falsă
    do: `${init};\nif (${cond}) {\n    do {\n${ind(ind(body))}\n        ${incr};\n    } while (${cond});\n}`,
  });

  const explain = {
    for: 'Inițializarea, condiția și incrementarea stau toate în antetul lui for.',
    while: 'Inițializarea urcă înainte de buclă, iar incrementarea coboară la finalul corpului.',
    do: 'do-while se execută cel puțin o dată, așa că îl „păzim” cu un if, exact ca în lecție.',
  };
</script>

<div class="lab">
  <div class="lab__grid2">
    <label>Inițializare <input bind:value={init} /></label>
    <label>Condiție <input bind:value={cond} /></label>
    <label>Incrementare <input bind:value={incr} /></label>
    <label>Corpul buclei <input bind:value={body} /></label>
  </div>
  <div class="lab__btns" role="group" aria-label="Transformă în">
    <button type="button" class="lab__btn" aria-pressed={target === 'for'} onclick={() => (target = 'for')}>→ for</button>
    <button type="button" class="lab__btn" aria-pressed={target === 'while'} onclick={() => (target = 'while')}>→ while</button>
    <button type="button" class="lab__btn" aria-pressed={target === 'do'} onclick={() => (target = 'do')}>→ do-while</button>
  </div>
  <div class="lab__grid2">
    <div>
      <p class="muted" style="margin-bottom:.5rem">Original (for)</p>
      <pre class="lab__code">{forms.for}</pre>
    </div>
    <div aria-live="polite">
      <p class="muted" style="margin-bottom:.5rem">Echivalent ({target === 'do' ? 'do-while' : target})</p>
      {#key target}<pre class="lab__code" style="animation: lab-in .5s both">{forms[target]}</pre>{/key}
      <p class="muted" style="margin-top:.6rem">💡 {explain[target]}</p>
    </div>
  </div>
</div>
