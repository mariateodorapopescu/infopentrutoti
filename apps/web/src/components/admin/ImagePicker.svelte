<!--
  Fereastra de alegere a unei imagini: încarci una nouă sau alegi din cele deja încărcate.
  Folosește <dialog> nativ: focusul rămâne în fereastră, Esc o închide, iar fundalul e inert.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { call } from '@/lib/api';

  interface Upload { id: number; url: string; originalName: string }
  let { onpick, onclose }: { onpick: (url: string) => void; onclose: () => void } = $props();

  let dlg: HTMLDialogElement | undefined = $state();
  let items = $state<Upload[]>([]);
  let error = $state('');
  let busy = $state(false);

  onMount(async () => {
    dlg?.showModal();
    const r = await call<{ items: Upload[] }>('GET', '/api/admin/uploads');
    if (r.ok) items = r.data.items;
  });

  async function upload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    error = '';
    if (file.size > 5 * 1024 * 1024) { error = 'Fișierul depășește 5 MB.'; return; }
    busy = true;
    const form = new FormData();
    form.append('file', file);
    const r = await call<Upload>('POST', '/api/admin/uploads', form);
    busy = false;
    if (!r.ok) { error = r.error; return; }
    onpick(r.data.url);
  }
</script>

<dialog bind:this={dlg} class="ip" onclose={onclose} aria-labelledby="ip-t">
  <div class="ip__head">
    <h2 id="ip-t">Alege o imagine</h2>
    <button type="button" class="btn btn--ghost btn--sm" onclick={() => dlg?.close()}>Închide</button>
  </div>
  <label class="ip__up">
    <span class="btn">{busy ? 'Se încarcă…' : 'Încarcă de pe calculator'}</span>
    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onchange={upload} disabled={busy} class="sr-only" />
    <span class="field__hint">JPEG, PNG, WebP sau GIF, maximum 5 MB.</span>
  </label>
  {#if error}<p class="field__err" role="alert">{error}</p>{/if}
  <ul class="ip__grid">
    {#each items as it (it.id)}
      <li><button type="button" onclick={() => onpick(it.url)} title={it.originalName}><img src={it.url} alt={it.originalName} loading="lazy" /></button></li>
    {/each}
  </ul>
</dialog>

<style>
  .ip { width: min(100% - 2rem, 52rem); max-height: 85vh; padding: 1.25rem; border: 1px solid var(--ink-3); border-radius: 1rem; background: var(--ink-2); color: var(--paper); }
  .ip::backdrop { background: rgb(4 5 10 / 0.8); }
  .ip__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
  .ip__head h2 { font-size: 1.1rem; }
  .ip__up { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem; cursor: pointer; }
  .ip__up:focus-within .btn { outline: 3px solid var(--volt); outline-offset: 3px; }
  .ip__grid { list-style: none; padding: 0; margin-top: 1rem; display: grid; gap: 0.6rem; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); }
  .ip__grid button { display: block; width: 100%; padding: 0; border: 2px solid transparent; border-radius: 0.5rem; overflow: hidden; background: var(--ink); }
  .ip__grid button:hover, .ip__grid button:focus-visible { border-color: var(--volt); }
  .ip__grid img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
</style>
