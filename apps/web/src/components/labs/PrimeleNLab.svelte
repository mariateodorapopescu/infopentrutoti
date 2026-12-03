<!-- Laborator: primele n numere care au o proprietate. Afișăm și câte numere am verificat. -->
<script lang="ts">
  let n = $state(10);
  let prop = $state<'para' | 'impara' | 'pal' | 'div3'>('para');
  let runId = $state(0);

  const digitSum = (x: number) => { let s = 0; while (x !== 0) { s += x % 10; x = Math.floor(x / 10); } return s; };
  const reverse = (x: number) => { let r = 0; while (x !== 0) { r = r * 10 + (x % 10); x = Math.floor(x / 10); } return r; };
  const props = {
    para: { label: 'suma cifrelor pară', test: (x: number) => digitSum(x) % 2 === 0, cpp: 's % 2 == 0' },
    impara: { label: 'suma cifrelor impară', test: (x: number) => digitSum(x) % 2 === 1, cpp: 's % 2 == 1' },
    pal: { label: 'palindrom', test: (x: number) => reverse(x) === x, cpp: 'oglindit(x) == x' },
    div3: { label: 'divizibil cu 3', test: (x: number) => x % 3 === 0, cpp: 'x % 3 == 0' },
  } as const;

  const result = $derived.by(() => {
    runId;
    const want = Math.max(1, Math.min(200, Math.trunc(Number(n)) || 1));
    const found: number[] = [];
    let x = 0, checked = 0;
    while (found.length < want) { checked++; if (props[prop].test(x)) found.push(x); x++; }
    return { found, checked, want };
  });
</script>

<div class="lab">
  <div class="lab__row">
    <label>Câte numere? (1–200) <input type="number" min="1" max="200" bind:value={n} style="width:8rem" /></label>
    <label>Proprietatea
      <select bind:value={prop}>
        {#each Object.entries(props) as [k, p]}<option value={k}>{p.label}</option>{/each}
      </select>
    </label>
    <button type="button" class="lab__btn lab__btn--primary" onclick={() => runId++}>▶ Rulează</button>
  </div>
  <div class="lab__out" aria-live="polite">
    <p class="muted">Primele {result.want} numere cu {props[prop].label} (am verificat {result.checked} numere, condiția <code>{props[prop].cpp}</code>):</p>
    {#key `${runId}-${prop}-${n}`}
      <div class="lab__chips" style="margin-top:.7rem">
        {#each result.found as v, i}<span style={`animation-delay:${Math.min(i, 40) * 30}ms`}>{v}</span>{/each}
      </div>
    {/key}
  </div>
</div>
