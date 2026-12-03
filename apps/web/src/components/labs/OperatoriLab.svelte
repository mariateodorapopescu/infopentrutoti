<!-- Laborator: expresii aritmetice (inclusiv % și împărțirea întreagă din C++) și logice, plus De Morgan. -->
<script lang="ts">
  let a = $state(17);
  let b = $state(5);
  let op = $state('/');
  let p = $state(1);
  let q = $state(0);
  let lop = $state('&&');

  const arith = $derived.by(() => {
    const x = Math.trunc(Number(a)), y = Math.trunc(Number(b));
    if ((op === '/' || op === '%') && y === 0) return { val: 'eroare: împărțire la 0', note: 'În C++, împărțirea la zero e o greșeală gravă.' };
    switch (op) {
      case '+': return { val: x + y, note: '' };
      case '-': return { val: x - y, note: '' };
      case '*': return { val: x * y, note: '' };
      case '/': return { val: Math.trunc(x / y), note: `Între doi întregi, / face împărțire întreagă (${x}/${y} = ${Math.trunc(x / y)}, nu ${(x / y).toFixed(2)}).` };
      case '%': return { val: x % y, note: `Restul împărțirii lui ${x} la ${y}.` };
      case '<': case '>': case '<=': case '>=': case '==': case '!=': {
        const r = { '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y, '==': x === y, '!=': x !== y }[op];
        return { val: r ? 1 : 0, note: `Expresie relațională: ${r ? 'adevărat (1)' : 'fals (0)'}.` };
      }
      default: return { val: '?', note: '' };
    }
  });

  const logic = $derived(lop === '&&' ? (p && q ? 1 : 0) : lop === '||' ? (p || q ? 1 : 0) : p ? 0 : 1);
  const dm1 = $derived([!(p && q) ? 1 : 0, (!p || !q) ? 1 : 0]);
  const dm2 = $derived([!(p || q) ? 1 : 0, (!p && !q) ? 1 : 0]);
</script>

<div class="lab__grid2">
  <div class="lab">
    <p class="lab__h">🔢 Expresii aritmetice</p>
    <div class="lab__row">
      <label>a <input type="number" bind:value={a} style="width:7rem" /></label>
      <label>operator
        <select bind:value={op}>
          {#each ['+', '-', '*', '/', '%', '<', '>', '<=', '>=', '==', '!='] as o}<option>{o}</option>{/each}
        </select>
      </label>
      <label>b <input type="number" bind:value={b} style="width:7rem" /></label>
    </div>
    <div class="lab__out" aria-live="polite">
      <p class="big">{a} {op} {b} = {arith.val}</p>
      {#if arith.note}<p class="muted">{arith.note}</p>{/if}
    </div>
  </div>

  <div class="lab">
    <p class="lab__h">🧠 Expresii logice</p>
    <div class="lab__row">
      {#if lop !== '!'}
        <label>p <select bind:value={p}><option value={0}>0</option><option value={1}>1</option></select></label>
      {/if}
      <label>operator <select bind:value={lop}><option>&&</option><option>||</option><option>!</option></select></label>
      <label>{lop === '!' ? 'p' : 'q'}
        {#if lop === '!'}
          <select bind:value={p}><option value={0}>0</option><option value={1}>1</option></select>
        {:else}
          <select bind:value={q}><option value={0}>0</option><option value={1}>1</option></select>
        {/if}
      </label>
    </div>
    <div class="lab__out" aria-live="polite">
      <p class="big">{lop === '!' ? `!${p}` : `${p} ${lop} ${q}`} = {logic}</p>
      <p class="muted">De Morgan: !(p && q) = {dm1[0]} și !p || !q = {dm1[1]} {dm1[0] === dm1[1] ? '✓' : '✗'} · !(p || q) = {dm2[0]} și !p && !q = {dm2[1]} {dm2[0] === dm2[1] ? '✓' : '✗'}</p>
    </div>
  </div>
</div>
