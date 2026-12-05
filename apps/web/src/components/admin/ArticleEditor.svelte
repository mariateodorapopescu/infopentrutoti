<!--
  Editorul de articole. Textul se scrie în Markdown (ca înainte în fișierele .md), cu
  previzualizare generată de API exact cum va apărea pe site (aceeași colorare a codului,
  aceeași curățare de HTML periculos).
  Ctrl+S salvează. Dacă ai modificări nesalvate și închizi pagina, browserul te întreabă.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { call } from '@/lib/api';
  import { CATEGORIES, CATEGORY_KEYS, SUBJECTS, SUBJECT_KEYS } from '@/data/site';
  import ImagePicker from './ImagePicker.svelte';

  interface Step { title: string; text: string; image: string }
  interface Poll { id: string; question: string; options: { id: string; label: string }[] }
  interface Article {
    slug: string; title: string; description: string; category: string; subject: string | null; position: number; featured: boolean;
    lab: string | null; poll: Poll | null; steps: Step[] | null; coverUrl: string | null; legacy: string | null;
    bodyMd: string; status: 'draft' | 'published';
  }

  let { article }: { article?: Article } = $props();
  const isNew = !article;
  const LABS = [
    ['', 'Fără laborator'], ['cifre', 'Cifrele unui număr'], ['operatori', 'Operatori'], ['bucle', 'Bucle'],
    ['transformator', 'Transformator de structuri'], ['matematica', 'Funcții matematice'], ['fisiere', 'Fișiere'], ['primele-n', 'Primele n valori'], ['chmod', 'Permisiuni Linux (chmod)'],
  ] as const;

  // ——— starea formularului ———
  let f = $state({
    slug: article?.slug ?? '',
    title: article?.title ?? '',
    description: article?.description ?? '',
    category: article?.category ?? 'tic',
    subject: article?.subject ?? '',
    position: article?.position ?? 99,
    featured: article?.featured ?? false,
    lab: article?.lab ?? '',
    coverUrl: article?.coverUrl ?? '',
    legacy: article?.legacy ?? '',
    bodyMd: article?.bodyMd ?? '## Primul titlu\n\nScrie aici. Pentru cod:\n\n```cpp\nint main() {\n  return 0;\n}\n```\n',
  });
  let steps = $state<Step[]>(article?.steps ? structuredClone(article.steps) : []);
  let hasPoll = $state(Boolean(article?.poll));
  let poll = $state<Poll>(article?.poll ? structuredClone(article.poll) : { id: '', question: '', options: [{ id: '', label: '' }, { id: '', label: '' }] });
  let status = $state<'draft' | 'published'>(article?.status ?? 'draft');
  let slugTouched = $state(!isNew);
  let dirty = $state(false);
  let busy = $state(false);
  let msg = $state<{ ok: boolean; text: string } | null>(null);
  let tab = $state<'edit' | 'preview'>('edit');
  let previewHtml = $state('');
  let textarea: HTMLTextAreaElement | undefined = $state();
  let picker = $state<null | { target: 'cover' | 'body' | number }>(null);

  const slugify = (t: string) =>
    t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  $effect(() => { if (!slugTouched) f.slug = slugify(f.title); });

  function payload() {
    const opt = (s: string) => (s.trim() ? s.trim() : null);
    return {
      ...(isNew ? { slug: f.slug } : {}),
      title: f.title, description: f.description, category: f.category,
      // materia contează doar la Facultate; în rest trimitem null (API-ul ar refuza altfel)
      subject: f.category === 'facultate' ? opt(f.subject) : null, position: Number(f.position) || 0,
      featured: f.featured, lab: opt(f.lab), coverUrl: opt(f.coverUrl), legacy: opt(f.legacy), bodyMd: f.bodyMd,
      steps: steps.length ? steps : null,
      poll: hasPoll ? { ...poll, id: poll.id || slugify(f.slug || f.title), options: poll.options.map((o) => ({ ...o, id: o.id || slugify(o.label) })) } : null,
    };
  }

  async function save(publish?: boolean) {
    if (busy) return;
    busy = true;
    msg = null;
    const r = isNew ? await call('POST', '/api/admin/articles', payload()) : await call('PUT', `/api/admin/articles/${f.slug}`, payload());
    if (!r.ok) { busy = false; msg = { ok: false, text: r.error }; return; }
    if (publish !== undefined) {
      const p = await call('POST', `/api/admin/articles/${f.slug}/${publish ? 'publish' : 'unpublish'}`);
      if (!p.ok) { busy = false; msg = { ok: false, text: p.error }; return; }
      status = publish ? 'published' : 'draft';
    }
    busy = false;
    dirty = false;
    if (isNew) {
      sessionStorage.setItem('adm-flash', publish ? 'Articolul a fost creat și publicat.' : 'Ciorna a fost salvată.');
      location.assign(`/admin/articole/${f.slug}`);
      return;
    }
    msg = { ok: true, text: publish === true ? 'Salvat și publicat.' : publish === false ? 'Salvat și retras de pe site.' : status === 'published' ? 'Salvat. Modificările sunt deja pe site.' : 'Ciorna a fost salvată.' };
  }

  // previzualizarea se cere la API doar când deschizi tab-ul (nu la fiecare tastă)
  async function showPreview() {
    tab = 'preview';
    previewHtml = '<p class="muted">Se generează…</p>';
    const r = await call<{ html: string }>('POST', '/api/admin/preview', { bodyMd: f.bodyMd });
    // HTML-ul vine de la API deja curățat (sanitize-html), deci e sigur de afișat
    previewHtml = r.ok ? r.data.html : `<p>${r.error}</p>`;
  }

  function insertAtCursor(text: string) {
    if (!textarea) { f.bodyMd += text; return; }
    const { selectionStart: a, selectionEnd: b } = textarea;
    f.bodyMd = f.bodyMd.slice(0, a) + text + f.bodyMd.slice(b);
    dirty = true;
    requestAnimationFrame(() => { textarea!.focus(); textarea!.selectionStart = textarea!.selectionEnd = a + text.length; });
  }

  function picked(url: string) {
    const t = picker?.target;
    if (t === 'cover') f.coverUrl = url;
    else if (t === 'body') insertAtCursor(`\n![Descrie imaginea](${url})\n`);
    else if (typeof t === 'number') steps[t]!.image = url;
    dirty = true;
    picker = null;
  }

  const moveStep = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    [steps[i], steps[j]] = [steps[j]!, steps[i]!];
    dirty = true;
  };

  onMount(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save(); } };
    const leave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener('keydown', key);
    addEventListener('beforeunload', leave);
    return () => { removeEventListener('keydown', key); removeEventListener('beforeunload', leave); };
  });
</script>

<form class="ed" oninput={() => (dirty = true)} onsubmit={(e) => { e.preventDefault(); void save(); }}>
  <div class="ed__main">
    <div class="field">
      <label for="title">Titlu</label>
      <input id="title" required maxlength="160" bind:value={f.title} class="ed__title" />
    </div>

    <div class="field">
      <label for="slug">Adresa paginii</label>
      <div class="ed__slug"><span>/articole/</span><input id="slug" bind:value={f.slug} oninput={() => (slugTouched = true)} disabled={!isNew} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby="slug-hint" /></div>
      <span id="slug-hint" class="field__hint">{isNew ? 'Se completează din titlu. Doar litere mici, cifre și cratime.' : 'Adresa nu se mai schimbă după creare, ca linkurile deja trimise să meargă în continuare.'}</span>
    </div>

    <div class="field">
      <label for="desc">Descriere scurtă</label>
      <textarea id="desc" rows="2" maxlength="220" bind:value={f.description} aria-describedby="desc-c"></textarea>
      <span id="desc-c" class="field__hint">{f.description.length}/220 · apare pe card și în Google</span>
    </div>

    <div class="field">
      <div class="ed__bar">
        <span class="field__label" id="body-l">Text (Markdown)</span>
        <div class="ed__tabs" role="tablist" aria-labelledby="body-l">
          <button type="button" role="tab" aria-selected={tab === 'edit'} onclick={() => (tab = 'edit')}>Scrie</button>
          <button type="button" role="tab" aria-selected={tab === 'preview'} onclick={showPreview}>Previzualizează</button>
        </div>
        <button type="button" class="btn btn--ghost btn--sm" onclick={() => (picker = { target: 'body' })}>Inserează imagine</button>
      </div>
      {#if tab === 'edit'}
        <textarea class="ed__md" rows="22" spellcheck="true" bind:value={f.bodyMd} bind:this={textarea} aria-labelledby="body-l" aria-describedby="md-hint"></textarea>
        <span id="md-hint" class="field__hint">## Titlu de secțiune · **îngroșat** · *cursiv* · [link](https://...) · ```cpp pentru cod · - listă</span>
      {:else}
        <div class="prose ed__preview">{@html previewHtml}</div>
      {/if}
    </div>

    <fieldset class="ed__box">
      <legend>Galerie pas cu pas <span class="muted">(opțional)</span></legend>
      {#each steps as s, i (i)}
        <div class="step">
          <span class="step__n">{String(i + 1).padStart(2, '0')}</span>
          <div class="step__f">
            <input aria-label={`Pasul ${i + 1}: titlu`} placeholder="Titlul pasului" bind:value={s.title} />
            <textarea aria-label={`Pasul ${i + 1}: text`} rows="2" placeholder="Ce face utilizatorul la acest pas" bind:value={s.text}></textarea>
            <div class="step__img">
              {#if s.image}<img src={s.image} alt="" />{/if}
              <button type="button" class="btn btn--ghost btn--sm" onclick={() => (picker = { target: i })}>{s.image ? 'Schimbă imaginea' : 'Alege imaginea'}</button>
            </div>
          </div>
          <div class="step__acts">
            <button type="button" class="btn btn--ghost btn--sm" onclick={() => moveStep(i, -1)} disabled={i === 0} aria-label={`Mută pasul ${i + 1} mai sus`}>Sus</button>
            <button type="button" class="btn btn--ghost btn--sm" onclick={() => moveStep(i, 1)} disabled={i === steps.length - 1} aria-label={`Mută pasul ${i + 1} mai jos`}>Jos</button>
            <button type="button" class="btn btn--danger btn--sm" onclick={() => { steps.splice(i, 1); dirty = true; }} aria-label={`Șterge pasul ${i + 1}`}>Șterge</button>
          </div>
        </div>
      {/each}
      <button type="button" class="btn btn--ghost btn--sm" onclick={() => { steps.push({ title: '', text: '', image: '' }); dirty = true; }}>Adaugă un pas</button>
    </fieldset>

    <fieldset class="ed__box">
      <legend><label><input type="checkbox" bind:checked={hasPoll} /> Sondaj la finalul articolului</label></legend>
      {#if hasPoll}
        <div class="field"><label for="pq">Întrebarea</label><input id="pq" bind:value={poll.question} maxlength="200" /></div>
        {#each poll.options as o, i (i)}
          <div class="opt">
            <input aria-label={`Varianta ${i + 1}`} placeholder={`Varianta ${i + 1}`} bind:value={o.label} maxlength="80" />
            {#if poll.options.length > 2}<button type="button" class="btn btn--danger btn--sm" onclick={() => poll.options.splice(i, 1)}>Scoate</button>{/if}
          </div>
        {/each}
        {#if poll.options.length < 6}<button type="button" class="btn btn--ghost btn--sm" onclick={() => poll.options.push({ id: '', label: '' })}>Adaugă variantă</button>{/if}
        {#if article?.poll}<p class="field__hint">Voturile existente rămân legate de variantele vechi; schimbă textul, nu ordinea.</p>{/if}
      {/if}
    </fieldset>
  </div>

  <aside class="ed__side">
    <div class="ed__box ed__pub">
      <p>Stare: <span class={`tag ${status === 'published' ? 'tag--pub' : ''}`}>{status === 'published' ? 'Publicat' : 'Ciornă'}</span>{#if dirty}<span class="muted"> · nesalvat</span>{/if}</p>
      <button class="btn" type="submit" disabled={busy}>{busy ? 'Se salvează…' : status === 'published' ? 'Salvează' : 'Salvează ciorna'}</button>
      {#if status === 'draft'}
        <button class="btn btn--ghost" type="button" disabled={busy} onclick={() => save(true)}>Salvează și publică</button>
      {:else}
        <button class="btn btn--ghost" type="button" disabled={busy} onclick={() => save(false)}>Retrage de pe site</button>
      {/if}
      <p class={`form__status ${msg?.ok ? 'form__status--ok' : 'form__status--err'}`} role="status" aria-live="polite">{msg?.text ?? ''}</p>
      <p class="field__hint">Ctrl+S salvează oricând.</p>
    </div>

    <div class="ed__box">
      <div class="field">
        <label for="cat">Categorie</label>
        <select id="cat" bind:value={f.category}>
          {#each CATEGORY_KEYS as k}<option value={k}>{CATEGORIES[k].title}</option>{/each}
        </select>
      </div>
      {#if f.category === 'facultate'}
        <div class="field">
          <label for="subj">Materia</label>
          <select id="subj" bind:value={f.subject} required aria-describedby="subj-hint">
            <option value="" disabled>Alege materia</option>
            {#each SUBJECT_KEYS as k}<option value={k}>{SUBJECTS[k].code}: {SUBJECTS[k].title}</option>{/each}
          </select>
          <p class="field__hint" id="subj-hint">Ordinea de mai jos devine numărul laboratorului (8 → Lab 08).</p>
        </div>
      {/if}
      <div class="field">
        <label for="pos">{f.category === 'facultate' ? 'Numărul laboratorului' : 'Ordinea în categorie'}</label>
        <input id="pos" type="number" min="0" max="999" bind:value={f.position} />
      </div>
      <label class="check"><input type="checkbox" bind:checked={f.featured} /> Recomandat pe prima pagină</label>
      <div class="field">
        <label for="lab">Laborator interactiv</label>
        <select id="lab" bind:value={f.lab}>
          {#each LABS as [v, l]}<option value={v}>{l}</option>{/each}
        </select>
      </div>
    </div>

    <div class="ed__box">
      <span class="field__label">Imagine de copertă</span>
      {#if f.coverUrl}<img class="cover" src={f.coverUrl} alt="Coperta curentă" />{/if}
      <div class="row">
        <button type="button" class="btn btn--ghost btn--sm" onclick={() => (picker = { target: 'cover' })}>{f.coverUrl ? 'Schimbă' : 'Alege imaginea'}</button>
        {#if f.coverUrl}<button type="button" class="btn btn--danger btn--sm" onclick={() => { f.coverUrl = ''; dirty = true; }}>Scoate</button>{/if}
      </div>
    </div>
  </aside>
</form>

{#if picker}
  <ImagePicker onpick={picked} onclose={() => (picker = null)} />
{/if}

<style>
  .ed { display: grid; gap: 1.5rem; align-items: start; }
  @media (min-width: 1100px) { .ed { grid-template-columns: minmax(0, 1fr) 19rem; } .ed__side { position: sticky; top: 1.5rem; } }
  .ed__main, .ed__side { display: grid; gap: 1.25rem; min-width: 0; }
  .ed__title { font: 700 1.3rem var(--font-body) !important; }
  .ed__slug { display: flex; align-items: center; border: 1px solid var(--ink-3); border-radius: 0.75rem; background: var(--ink); }
  .ed__slug span { padding-left: 1rem; font: 500 0.85rem var(--font-mono); color: var(--muted); }
  .ed__slug input { border: 0 !important; box-shadow: none !important; padding-left: 0.2rem !important; font: 500 0.9rem var(--font-mono) !important; }
  .ed__slug input:disabled { color: var(--muted); }
  .ed__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem; }
  .ed__tabs { display: inline-flex; border: 1px solid var(--ink-3); border-radius: 0.5rem; overflow: hidden; margin-right: auto; }
  .ed__tabs button { padding: 0.3rem 0.8rem; border: 0; background: none; color: var(--muted); font-size: 0.85rem; font-weight: 600; }
  .ed__tabs button[aria-selected='true'] { background: var(--ink-3); color: var(--paper); }
  .ed__md { font: 400 0.9rem/1.6 var(--font-mono) !important; resize: vertical; min-height: 24rem; }
  .ed__preview { min-height: 24rem; padding: 1.25rem; border: 1px solid var(--ink-3); border-radius: 0.75rem; background: var(--ink); max-width: none; }
  .ed__preview :global(> :first-child) { margin-top: 0; }
  .ed__box { display: grid; gap: 0.9rem; padding: 1.1rem; border: 1px solid var(--ink-3); border-radius: 0.9rem; background: var(--ink-2); min-width: 0; }
  fieldset.ed__box { margin: 0; }
  legend { padding: 0 0.4rem; font-weight: 700; }
  .ed__pub .btn { width: 100%; }
  .check { display: flex; gap: 0.6rem; align-items: center; font-weight: 600; }
  .cover { border-radius: 0.6rem; aspect-ratio: 16 / 9; object-fit: cover; width: 100%; }
  .row { display: flex; gap: 0.5rem; }
  .step { display: grid; grid-template-columns: 2rem minmax(0, 1fr) auto; gap: 0.8rem; padding-bottom: 0.9rem; border-bottom: 1px solid var(--ink-3); }
  .step__n { font: 700 0.9rem var(--font-mono); color: var(--muted); padding-top: 0.7rem; }
  .step__f { display: grid; gap: 0.5rem; }
  .step__f input, .step__f textarea, .opt input { width: 100%; background: var(--ink); border: 1px solid var(--ink-3); border-radius: 0.6rem; padding: 0.6rem 0.8rem; }
  .step__img { display: flex; align-items: center; gap: 0.8rem; }
  .step__img img { width: 7rem; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 0.4rem; }
  .step__acts { display: grid; gap: 0.3rem; align-content: start; }
  .opt { display: flex; gap: 0.5rem; }
  @media (max-width: 640px) { .step { grid-template-columns: 1fr; } .step__acts { display: flex; } }
</style>
