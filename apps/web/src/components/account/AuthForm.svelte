<!--
  Formularele de cont: conectare, înregistrare, „am uitat parola” și „parolă nouă”.
  Validăm în browser pentru un răspuns rapid, dar regulile adevărate sunt pe server
  (validarea din browser se poate ocoli oricând). Mesajele de eroare vin de la API, în română.
-->
<script lang="ts">
  import { call, safeNext } from '@/lib/api';
  import PasswordField from './PasswordField.svelte';

  let { mode, token = '', next = '' }: { mode: 'login' | 'register' | 'forgot' | 'reset'; token?: string; next?: string } = $props();

  let name = $state('');
  let email = $state('');
  let password = $state('');
  let confirm = $state('');
  let touched = $state(false);
  let busy = $state(false);
  let error = $state('');
  let done = $state(false);

  const emailOk = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()));
  const errors = $derived({
    name: mode === 'register' && name.trim().length < 2 ? 'Scrie-ți numele (minim 2 caractere).' : '',
    email: (mode === 'login' || mode === 'register' || mode === 'forgot') && !emailOk ? 'Adresa de e-mail nu pare validă.' : '',
    password:
      mode === 'forgot' ? '' :
      mode === 'login' ? (password ? '' : 'Scrie parola.') :
      password.length < 10 ? 'Minim 10 caractere.' : '',
    confirm: mode === 'reset' && confirm !== password ? 'Parolele nu sunt identice.' : '',
  });
  const valid = $derived(Object.values(errors).every((e) => !e));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    touched = true;
    error = '';
    if (!valid || busy) return;
    busy = true;
    const r =
      mode === 'login' ? await call('POST', '/api/auth/login', { email: email.trim(), password }) :
      mode === 'register' ? await call('POST', '/api/auth/register', { name: name.trim(), email: email.trim(), password }) :
      mode === 'forgot' ? await call('POST', '/api/auth/forgot', { email: email.trim() }) :
      await call('POST', '/api/auth/reset', { token, password });
    busy = false;
    if (!r.ok) { error = r.error; return; }
    if (mode === 'login' || mode === 'register') location.assign(safeNext(next));
    else done = true;
  }

  const submitLabel = { login: 'Intră în cont', register: 'Creează contul', forgot: 'Trimite linkul', reset: 'Salvează parola nouă' }[mode];
</script>

{#if done && mode === 'forgot'}
  <div class="done" role="status">
    <h2>Verifică-ți e-mailul</h2>
    <p>Dacă <strong>{email.trim()}</strong> are cont pe site, în câteva momente primești un link pentru o parolă nouă. Linkul e valabil o oră.</p>
    <p class="field__hint">Nu apare? Uită-te și în Spam sau Promoții.</p>
  </div>
{:else if done && mode === 'reset'}
  <div class="done" role="status">
    <h2>Gata, parola e schimbată</h2>
    <p>Din motive de siguranță te-am deconectat de pe toate dispozitivele. Intră în cont cu parola nouă.</p>
    <a class="btn" href="/cont/autentificare">Intră în cont</a>
  </div>
{:else if mode === 'reset' && !token}
  <div class="done" role="alert">
    <h2>Linkul nu e complet</h2>
    <p>Deschide linkul exact cum a venit pe e-mail sau cere unul nou.</p>
    <a class="btn" href="/cont/am-uitat-parola">Cere un link nou</a>
  </div>
{:else}
  <form class="form" onsubmit={submit} novalidate>
    {#if mode === 'register'}
      <div class="field">
        <label for="name">Nume</label>
        <input id="name" name="name" autocomplete="name" maxlength="100" required bind:value={name} aria-invalid={touched && errors.name ? 'true' : undefined} aria-describedby={touched && errors.name ? 'name-err' : undefined} />
        {#if touched && errors.name}<span id="name-err" class="field__err">{errors.name}</span>{/if}
      </div>
    {/if}

    {#if mode !== 'reset'}
      <div class="field">
        <label for="email">E-mail</label>
        <input id="email" name="email" type="email" autocomplete={mode === 'register' ? 'email' : 'username'} inputmode="email" maxlength="254" required bind:value={email} aria-invalid={touched && errors.email ? 'true' : undefined} aria-describedby={touched && errors.email ? 'email-err' : undefined} />
        {#if touched && errors.email}<span id="email-err" class="field__err">{errors.email}</span>{/if}
      </div>
    {/if}

    {#if mode !== 'forgot'}
      <PasswordField
        id="password"
        label={mode === 'reset' ? 'Parola nouă' : 'Parola'}
        bind:value={password}
        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
        hint={mode === 'login' ? '' : 'Minim 10 caractere. O frază ușor de ținut minte e mai sigură decât un cuvânt cu simboluri.'}
        error={touched ? errors.password : ''}
        minlength={mode === 'login' ? undefined : 10}
      />
    {/if}
    {#if mode === 'reset'}
      <PasswordField id="confirm" label="Scrie parola încă o dată" bind:value={confirm} autocomplete="new-password" error={touched ? errors.confirm : ''} />
    {/if}

    {#if mode === 'login'}
      <a class="forgot" href="/cont/am-uitat-parola">Ai uitat parola?</a>
    {/if}

    <button class="btn" type="submit" disabled={busy}>{busy ? 'Un moment…' : submitLabel}</button>
    <p class="form__status form__status--err" role="alert">{error}</p>
  </form>
{/if}

<style>
  .forgot { justify-self: start; margin-top: -0.4rem; font-size: 0.9rem; color: var(--muted); }
  .forgot:hover { color: var(--paper); }
  .btn { width: 100%; }
  .done { display: grid; gap: 1rem; }
  .done h2 { font-family: var(--font-body); font-size: var(--step-1); font-weight: 700; letter-spacing: 0; color: var(--volt); }
  .done p { color: var(--muted); }
  .done .btn { justify-self: start; width: auto; }
</style>
