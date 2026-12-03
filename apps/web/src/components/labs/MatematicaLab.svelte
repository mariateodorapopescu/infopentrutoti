<!-- Laborator: calculator pentru funcțiile din <cmath>, cu expresia C++ corespunzătoare. -->
<script lang="ts">
  type Fn = { id: string; label: string; group: string; two?: boolean; trig?: boolean; f: (x: number, y: number) => number };
  const FNS: Fn[] = [
    { id: 'abs', label: 'abs(x)', group: 'De bază', f: (x) => Math.abs(x) },
    { id: 'sqrt', label: 'sqrt(x)', group: 'De bază', f: (x) => Math.sqrt(x) },
    { id: 'pow', label: 'pow(x, y)', group: 'De bază', two: true, f: (x, y) => Math.pow(x, y) },
    { id: 'ceil', label: 'ceil(x)', group: 'De bază', f: (x) => Math.ceil(x) },
    { id: 'floor', label: 'floor(x)', group: 'De bază', f: (x) => Math.floor(x) },
    { id: 'round', label: 'round(x)', group: 'De bază', f: (x) => Math.round(x) },
    { id: 'sin', label: 'sin(x)', group: 'Trigonometrice', trig: true, f: (x) => Math.sin(x) },
    { id: 'cos', label: 'cos(x)', group: 'Trigonometrice', trig: true, f: (x) => Math.cos(x) },
    { id: 'tan', label: 'tan(x)', group: 'Trigonometrice', trig: true, f: (x) => Math.tan(x) },
    { id: 'exp', label: 'exp(x)', group: 'Exponențiale', f: (x) => Math.exp(x) },
    { id: 'log', label: 'log(x)', group: 'Exponențiale', f: (x) => Math.log(x) },
    { id: 'log10', label: 'log10(x)', group: 'Exponențiale', f: (x) => Math.log10(x) },
  ];
  const groups = [...new Set(FNS.map((f) => f.group))];

  let fnId = $state('pow');
  let x = $state(2);
  let y = $state(10);
  let deg = $state(true);

  const fn = $derived(FNS.find((f) => f.id === fnId)!);
  const arg = $derived(fn.trig && deg ? (Number(x) * Math.PI) / 180 : Number(x));
  const value = $derived(fn.f(arg, Number(y)));
  const shown = $derived(Number.isNaN(value) ? 'NaN (în afara domeniului!)' : Number.isFinite(value) ? String(Math.round(value * 1e6) / 1e6) : '∞');
  const cpp = $derived(
    fn.two ? `pow(${x}, ${y})` : fn.trig && deg ? `${fn.id}(${x} * M_PI / 180)` : `${fn.id}(${x})`,
  );
</script>

<div class="lab">
  <div class="lab__row">
    <label>Funcția
      <select bind:value={fnId}>
        {#each groups as g}
          <optgroup label={g}>{#each FNS.filter((f) => f.group === g) as f}<option value={f.id}>{f.label}</option>{/each}</optgroup>
        {/each}
      </select>
    </label>
    <label>x <input type="number" step="any" bind:value={x} style="width:8rem" /></label>
    {#if fn.two}<label>y <input type="number" step="any" bind:value={y} style="width:8rem" /></label>{/if}
    {#if fn.trig}
      <div class="lab__btns" role="group" aria-label="Unitate de măsură">
        <button type="button" class="lab__btn" aria-pressed={deg} onclick={() => (deg = true)}>grade</button>
        <button type="button" class="lab__btn" aria-pressed={!deg} onclick={() => (deg = false)}>radiani</button>
      </div>
    {/if}
  </div>
  <div class="lab__out" aria-live="polite">
    <p class="muted">În C++: <code>{cpp}</code></p>
    <p class="big">= {shown}</p>
    {#if fn.trig && deg}<p class="muted">Funcțiile din cmath lucrează în radiani, de aceea transformăm: x · π / 180.</p>{/if}
  </div>
</div>
