<!--
  „Contul meu”: deconectare, schimbarea parolei și ștergerea contului (dreptul de a fi uitat, GDPR).
  Acțiunile importante cer parola actuală: dacă cineva găsește laptopul deschis, nu-ți poate
  schimba parola sau șterge contul doar cu un click.
-->
<script lang="ts">
  import { call } from '@/lib/api';
  import PasswordField from './PasswordField.svelte';

  let { isAdmin = false }: { isAdmin?: boolean } = $props();

  let current = $state('');
  let next = $state('');
  let pwMsg = $state<{ ok: boolean; text: string } | null>(null);
  let pwBusy = $state(false);

  let delOpen = $state(false);
  let delPassword = $state('');
  let delError = $state('');

  async function logout() {
    await call('POST', '/api/auth/logout');
    location.assign('/');
  }

  async function changePassword(e: SubmitEvent) {
    e.preventDefault();
    pwMsg = null;
    if (next.length < 10) { pwMsg = { ok: false, text: 'Parola nouă trebuie să aibă minim 10 caractere.' }; return; }
    pwBusy = true;
    const r = await call('POST', '/api/account/password', { current, next });
    pwBusy = false;
    if (!r.ok) { pwMsg = { ok: false, text: r.error }; return; }
    current = next = '';
    pwMsg = { ok: true, text: 'Parola a fost schimbată. Celelalte dispozitive au fost deconectate.' };
  }

  async function deleteAccount(e: SubmitEvent) {
    e.preventDefault();
    delError = '';
    const r = await call('DELETE', '/api/account', { password: delPassword });
    if (!r.ok) { delError = r.error; return; }
    location.assign('/');
  }
</script>

<div class="acc">
  <div class="acc__row">
    {#if isAdmin}<a class="btn" href="/admin">Panou de administrare</a>{/if}
    <button class="btn btn--ghost" type="button" onclick={logout}>Ieși din cont</button>
  </div>

  <details class="acc__sec">
    <summary>Schimbă parola</summary>
    <form class="form" onsubmit={changePassword}>
      <PasswordField id="current" label="Parola actuală" bind:value={current} />
      <PasswordField id="next" label="Parola nouă" bind:value={next} autocomplete="new-password" hint="Minim 10 caractere." minlength={10} />
      <button class="btn" type="submit" disabled={pwBusy}>{pwBusy ? 'Un moment…' : 'Salvează'}</button>
      <p class={`form__status ${pwMsg?.ok ? 'form__status--ok' : 'form__status--err'}`} role="status">{pwMsg?.text ?? ''}</p>
    </form>
  </details>

  <details class="acc__sec acc__sec--danger" bind:open={delOpen}>
    <summary>Șterge contul</summary>
    <form class="form" onsubmit={deleteAccount}>
      <p class="field__hint">Contul și datele lui se șterg definitiv. Nu se poate anula.</p>
      <PasswordField id="del-password" label="Confirmă cu parola" bind:value={delPassword} error={delError} />
      <button class="btn btn--danger" type="submit">Șterg definitiv contul</button>
    </form>
  </details>
</div>

<style>
  .acc { display: grid; gap: 1rem; }
  .acc__row { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .acc__sec { border-top: 1px solid var(--ink-3); padding-top: 1rem; }
  .acc__sec summary { cursor: pointer; font-weight: 700; }
  .acc__sec .form { margin-top: 1rem; }
  .acc__sec--danger summary { color: var(--coral); }
  .btn--danger { background: var(--coral); color: var(--ink); }
</style>
