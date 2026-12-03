<!-- Laborator: simulează lucrul cu un fișier text (citire, scriere, adăugare) și generează codul C++. -->
<script lang="ts">
  let file = $state('numere.txt');
  let content = $state('10 20 30\n5 15');
  let op = $state<'suma' | 'stat' | 'append' | 'write'>('suma');
  let extra = $state('42');
  let output = $state('');
  let ran = $state(false);

  const nums = () => content.split(/\s+/).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));

  function run() {
    ran = true;
    const v = nums();
    if (op === 'suma') {
      output = v.length ? `Suma: ${v.reduce((a, b) => a + b, 0)}` : 'Fișierul nu conține numere.';
    } else if (op === 'stat') {
      if (!v.length) { output = 'Fișierul nu conține numere.'; return; }
      const s = v.reduce((a, b) => a + b, 0);
      output = `Statistici pentru ${v.length} numere:\nSuma: ${s}\nMedia: ${Math.round((s / v.length) * 100) / 100}\nMinim: ${Math.min(...v)}\nMaxim: ${Math.max(...v)}`;
    } else if (op === 'append') {
      content = `${content.replace(/\s*$/, '')}\n${extra}`;
      output = `Am adăugat „${extra}” la sfârșitul fișierului (ios::app).`;
    } else {
      content = extra;
      output = `Fișierul a fost suprascris (ofstream șterge conținutul vechi!).`;
    }
  }

  const code = $derived.by(() => {
    const safe = file.replace(/"/g, '');
    if (op === 'suma') return `ifstream f("${safe}");\nint x, suma = 0;\nwhile (f >> x) {\n    suma += x;\n}\ncout << "Suma: " << suma;\nf.close();`;
    if (op === 'stat') return `ifstream f("${safe}");\ndouble x, suma = 0, minim = 1e9, maxim = -1e9;\nint count = 0;\nwhile (f >> x) {\n    suma += x; count++;\n    if (x < minim) minim = x;\n    if (x > maxim) maxim = x;\n}\ncout << "Media: " << suma / count;\nf.close();`;
    if (op === 'append') return `fstream h("${safe}", ios::app);\nh << "\\n${extra}";\nh.close();`;
    return `ofstream g("${safe}");\ng << "${extra}";\ng.close();`;
  });
</script>

<div class="lab">
  <div class="lab__grid2">
    <div class="lab" style="padding:0;border:0;background:none">
      <label>Numele fișierului <input bind:value={file} /></label>
      <label>Conținutul fișierului <textarea bind:value={content}></textarea></label>
    </div>
    <div class="lab" style="padding:0;border:0;background:none">
      <label>Operația
        <select bind:value={op}>
          <option value="suma">Citire: suma numerelor</option>
          <option value="stat">Citire: statistici</option>
          <option value="append">Adăugare la sfârșit (ios::app)</option>
          <option value="write">Scriere (suprascrie)</option>
        </select>
      </label>
      {#if op === 'append' || op === 'write'}<label>Text de scris <input bind:value={extra} /></label>{/if}
      <div><button type="button" class="lab__btn lab__btn--primary" onclick={run}>▶ Rulează programul</button></div>
    </div>
  </div>
  <div class="lab__grid2">
    <pre class="lab__code" aria-label="Codul C++">{code}</pre>
    <div class="lab__out" aria-live="polite">
      <p class="muted">🖥️ Ieșire:</p>
      {#if ran}<pre style="margin-top:.5rem;font-family:var(--font-mono);white-space:pre-wrap">{output}</pre>{:else}<p class="muted">Apasă „Rulează programul”.</p>{/if}
    </div>
  </div>
</div>
