<!--
  Formularul de contact. Validare în browser (rapidă, pentru utilizator) ȘI pe server
  (obligatorie, pentru securitate — validarea din browser poate fi ocolită oricând).
  Câmpul ascuns „website” e un honeypot: oamenii nu-l văd, roboții de spam îl completează.
-->
<script lang="ts">
  import { api, apiEnabled } from '@/lib/api';

  let name = $state('');
  let email = $state('');
  let message = $state('');
  let website = $state('');
  let status = $state<'idle' | 'sending' | 'ok' | 'error' | 'rate' | 'offline'>('idle');
  let touched = $state(false);

  const errors = $derived({
    name: name.trim().length < 2 ? 'Scrie-ți numele (minim 2 caractere).' : '',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? '' : 'Adresa de e-mail nu pare validă.',
    message: message.trim().length < 10 ? 'Mesajul trebuie să aibă minim 10 caractere.' : message.length > 2000 ? 'Maxim 2000 de caractere.' : '',
  });
  const valid = $derived(!errors.name && !errors.email && !errors.message);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    touched = true;
    if (!valid || status === 'sending') return;
    status = 'sending';
    const res = await api.contact({ name: name.trim(), email: email.trim(), message: message.trim(), website });
    if (res.ok) { status = 'ok'; name = email = message = ''; touched = false; }
    else status = res.error === 'rate' ? 'rate' : res.error === 'offline' ? 'offline' : 'error';
  }
</script>

<form class="cf" onsubmit={submit} novalidate>
  <div class="cf__row">
    <label>Nume *
      <input name="name" autocomplete="name" bind:value={name} aria-invalid={touched && !!errors.name} aria-describedby="e-name" />
      {#if touched && errors.name}<span id="e-name" class="cf__err">{errors.name}</span>{/if}
    </label>
    <label>E-mail *
      <input name="email" type="email" autocomplete="email" bind:value={email} aria-invalid={touched && !!errors.email} aria-describedby="e-email" />
      {#if touched && errors.email}<span id="e-email" class="cf__err">{errors.email}</span>{/if}
    </label>
  </div>
  <label>Mesaj *
    <textarea name="message" rows="6" maxlength="2000" bind:value={message} aria-invalid={touched && !!errors.message} aria-describedby="e-msg c-msg"></textarea>
    <span id="c-msg" class="cf__count">{message.length}/2000</span>
    {#if touched && errors.message}<span id="e-msg" class="cf__err">{errors.message}</span>{/if}
  </label>
  <div class="cf__hp" aria-hidden="true">
    <label>Nu completa acest câmp <input name="website" tabindex="-1" autocomplete="off" bind:value={website} /></label>
  </div>

  <button class="btn" type="submit" disabled={status === 'sending'}>
    {status === 'sending' ? 'Se trimite…' : 'Trimite mesajul →'}
  </button>

  <p class="cf__status" role="status" aria-live="polite">
    {#if status === 'ok'}✅ Mesajul a fost trimis. Îți răspund cât de repede pot!
    {:else if status === 'rate'}⏳ Ai trimis mai multe mesaje la rând. Încearcă din nou peste câteva minute.
    {:else if status === 'error'}❌ Ceva n-a mers. Verifică datele și mai încearcă o dată.
    {:else if status === 'offline'}📡 Serverul nu e disponibil acum{apiEnabled ? '' : ' (API-ul nu e configurat)'}. Scrie-mi pe LinkedIn sau GitHub.{/if}
  </p>
</form>

<style>
  .cf { display: grid; gap: 1.2rem; }
  .cf__row { display: grid; gap: 1.2rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
  label { display: grid; gap: 0.4rem; font-weight: 700; font-size: 0.95rem; }
  input, textarea { background: var(--ink); border: 1px solid var(--ink-3); border-radius: 0.9rem; padding: 0.9rem 1rem; font-weight: 400; }
  input:focus, textarea:focus { outline: none; border-color: var(--volt); box-shadow: 0 0 0 3px color-mix(in oklab, var(--volt) 25%, transparent); }
  [aria-invalid='true'] { border-color: var(--coral); }
  .cf__err { color: var(--coral); font-weight: 600; font-size: 0.85rem; }
  .cf__count { justify-self: end; font: 500 0.78rem var(--font-mono); color: var(--muted); }
  .cf__hp { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
  .btn { justify-self: start; }
  .cf__status { min-height: 1.5em; font-weight: 600; }
</style>
