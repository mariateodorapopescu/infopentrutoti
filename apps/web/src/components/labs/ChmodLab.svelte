<!--
  Laborator: permisiunile Linux. Bifezi r, w, x pentru owner, grup și ceilalți și vezi pe loc
  codul octal (754), rândul din `ls -l` și comanda chmod. Merge și invers: scrii codul, se bifează singur.
-->
<script lang="ts">
  type Who = 'u' | 'g' | 'o';
  type Bit = 'r' | 'w' | 'x';
  const WHO: { key: Who; label: string; hint: string }[] = [
    { key: 'u', label: 'Owner', hint: 'proprietarul (maria)' },
    { key: 'g', label: 'Grup', hint: 'grupul (profesori)' },
    { key: 'o', label: 'Ceilalți', hint: 'toți ceilalți' },
  ];
  const BITS: { key: Bit; value: number }[] = [
    { key: 'r', value: 4 },
    { key: 'w', value: 2 },
    { key: 'x', value: 1 },
  ];
  const PRESETS = [
    { code: '755', when: 'scripturi, directoare' },
    { code: '644', when: 'fișiere obișnuite' },
    { code: '700', when: 'doar owner-ul' },
    { code: '600', when: 'fișier privat' },
    { code: '750', when: 'owner + grup' },
    { code: '640', when: 'grupul citește' },
    { code: '777', when: 'de evitat' },
  ];

  let perms = $state<Record<Who, Record<Bit, boolean>>>({
    u: { r: true, w: true, x: true },
    g: { r: true, w: false, x: true },
    o: { r: true, w: false, x: false },
  });
  let kind = $state<'f' | 'd'>('f');
  let typed = $state('754');

  const digit = (w: Who) => BITS.reduce((s, b) => s + (perms[w][b.key] ? b.value : 0), 0);
  const letters = (w: Who) => BITS.map((b) => (perms[w][b.key] ? b.key : '-')).join('');
  const octal = $derived(WHO.map((w) => digit(w.key)).join(''));
  const lsLine = $derived(`${kind === 'd' ? 'd' : '-'}${WHO.map((w) => letters(w.key)).join('')}`);
  const name = $derived(kind === 'd' ? 'proiect/' : 'todo_list');
  const valid = $derived(/^[0-7]{3}$/.test(typed.trim()));

  // bifele schimbă codul scris; codul scris (dacă e valid) schimbă bifele
  $effect(() => { typed = octal; });
  function fromCode(code: string) {
    typed = code;
    if (!/^[0-7]{3}$/.test(code.trim())) return;
    code.trim().split('').forEach((d, i) => {
      const n = Number(d);
      const w = WHO[i]!.key;
      for (const b of BITS) perms[w][b.key] = (n & b.value) !== 0;
    });
  }

  const ACTIONS: Record<'f' | 'd', Record<Bit, string>> = {
    f: { r: 'citească', w: 'modifice', x: 'ruleze ca program' },
    d: { r: 'vadă conținutul (ls)', w: 'creeze și șteargă fișiere în el', x: 'intre în el (cd)' },
  };
  function explain(w: Who) {
    const can = BITS.filter((b) => perms[w][b.key]).map((b) => `să ${ACTIONS[kind][b.key]}`);
    const who = WHO.find((x) => x.key === w)!.label;
    const many = w === 'o'; // „ceilalți” e la plural
    if (!can.length) return `${who}: ${many ? 'nu au' : 'nu are'} niciun drept.`;
    const list = can.length === 1 ? can[0] : `${can.slice(0, -1).join(', ')} și ${can.at(-1)}`;
    return `${who}: ${many ? 'pot' : 'poate'} ${list}.`;
  }
  const warning = $derived.by(() => {
    if (perms.o.w) return 'Atenție: oricine de pe sistem poate modifica. Aproape niciodată nu vrei asta.';
    if (kind === 'd' && WHO.some((w) => perms[w.key].r && !perms[w.key].x)) return 'La un director, r fără x nu ajută prea mult: vezi numele fișierelor, dar nu poți intra cu cd.';
    return '';
  });
</script>

<div class="lab chmod">
  <div class="lab__row">
    <fieldset class="seg">
      <legend>Ce verificăm?</legend>
      <label><input type="radio" name="chmod-kind" value="f" bind:group={kind} /> Fișier</label>
      <label><input type="radio" name="chmod-kind" value="d" bind:group={kind} /> Director</label>
    </fieldset>
    <label>Codul octal
      <input
        type="text" inputmode="numeric" maxlength="3" autocomplete="off" spellcheck="false"
        value={typed} oninput={(e) => fromCode(e.currentTarget.value)}
        aria-invalid={!valid} aria-describedby="chmod-code-hint" style="width:7rem"
      />
    </label>
    <p id="chmod-code-hint" class="hint" class:hint--err={!valid}>
      {valid ? 'Trei cifre de la 0 la 7.' : 'Scrie exact trei cifre de la 0 la 7 (ex: 640).'}
    </p>
  </div>

  <table class="grid">
    <caption class="sr-only">Permisiunile pentru owner, grup și ceilalți</caption>
    <thead>
      <tr><th scope="col"><span class="sr-only">Cine</span></th>{#each BITS as b}<th scope="col">{b.key} <small>= {b.value}</small></th>{/each}<th scope="col">Cifra</th></tr>
    </thead>
    <tbody>
      {#each WHO as w}
        <tr>
          <th scope="row">{w.label}<small>{w.hint}</small></th>
          {#each BITS as b}
            <td>
              <label class="bit">
                <input type="checkbox" bind:checked={perms[w.key][b.key]} aria-label={`${w.label}: ${b.key}`} />
                <span aria-hidden="true">{perms[w.key][b.key] ? b.key : '-'}</span>
              </label>
            </td>
          {/each}
          <td class="sum">{digit(w.key)}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <div class="lab__out" aria-live="polite">
    <p class="muted">Rândul din <code>ls -l</code></p>
    <p class="ls"><span class="ls__p">{lsLine}</span> 1 maria profesori 4096 dec 5 12:00 {name}</p>
    <p class="muted" style="margin-top:.9rem">Comanda</p>
    <p class="big">chmod {octal} {name}</p>
    <ul class="why">
      {#each WHO as w}<li>{explain(w.key)}</li>{/each}
    </ul>
    {#if warning}<p class="warn" role="note">{warning}</p>{/if}
  </div>

  <div>
    <p class="muted presets-t">Permisiuni frecvente</p>
    <div class="lab__btns">
      {#each PRESETS as p}
        <button type="button" class="lab__btn" aria-pressed={octal === p.code} onclick={() => fromCode(p.code)}>
          {p.code} <small>{p.when}</small>
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  .seg { display: flex; gap: 0.4rem; border: 0; padding: 0; margin: 0; }
  .seg legend { font: 600 var(--step--1) var(--font-mono); color: var(--muted); margin-bottom: 0.35rem; padding: 0; }
  .seg label { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.6rem 0.9rem; border: 1px solid var(--ink-3); border-radius: 99px; color: var(--paper); cursor: pointer; }
  .seg label:has(input:checked) { border-color: var(--cat); background: color-mix(in oklab, var(--cat) 14%, var(--ink)); }
  .seg input { accent-color: var(--cat); }
  .hint { flex-basis: 100%; margin: -0.4rem 0 0; font-size: 0.85rem; color: var(--muted); }
  .hint--err { color: #ff8a7a; }

  .grid { width: 100%; max-width: 34rem; border-collapse: separate; border-spacing: 0.4rem; font-family: var(--font-mono); }
  .grid th { text-align: left; font-weight: 700; color: var(--paper); }
  .grid thead th { text-align: center; color: var(--muted); font-weight: 600; }
  .grid th small, .grid thead small { display: block; font-weight: 500; color: var(--muted); font-size: 0.75rem; }
  .grid tbody th small { margin-top: 0.15rem; }
  .bit { display: grid; place-items: center; position: relative; }
  .bit input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
  .bit span {
    display: grid; place-items: center; width: 100%; min-width: 2.75rem; height: 2.75rem; border-radius: 0.7rem;
    border: 1px solid var(--ink-3); background: var(--ink); font: 800 1.15rem var(--font-mono); color: var(--muted);
    transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.25s var(--ease-out);
  }
  .bit input:checked + span { background: var(--cat); color: var(--ink); border-color: var(--cat); }
  .bit input:focus-visible + span { outline: 3px solid color-mix(in oklab, var(--cat) 60%, transparent); outline-offset: 2px; }
  .bit:hover span { transform: translateY(-2px); }
  .sum { text-align: center; font: 800 var(--step-2) var(--font-display); color: var(--cat); }

  .ls { font: 600 clamp(0.85rem, 0.75rem + 0.5vw, 1.05rem) var(--font-mono); overflow-x: auto; white-space: nowrap; margin-top: 0.3rem; }
  .ls__p { color: var(--cat); }
  .big { font-family: var(--font-mono) !important; font-size: var(--step-2) !important; margin-top: 0.2rem; }
  .why { margin: 1rem 0 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; color: var(--paper); font-size: 0.95rem; }
  .warn { margin-top: 0.9rem; padding: 0.7rem 0.9rem; border-left: 3px solid #ff8a7a; background: color-mix(in oklab, #ff8a7a 10%, var(--ink)); font-size: 0.92rem; }
  .presets-t { margin-bottom: 0.6rem; font-size: 0.9rem; }
  .lab__btn small { font-weight: 500; opacity: 0.75; margin-left: 0.3rem; }
  @media (prefers-reduced-motion: reduce) { .bit:hover span { transform: none; } }
</style>
