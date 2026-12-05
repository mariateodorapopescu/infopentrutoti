<!--
  Câmp de parolă cu buton „Arată / Ascunde”.
  De ce? Pe telefon greșești ușor o literă și nu vezi; butonul te lasă să verifici ce ai scris.
  Accesibilitate: butonul e un „toggle” (aria-pressed), are text vizibil, nu doar o iconiță,
  și e legat de câmp prin aria-controls. Nu trimite formularul (type="button").
-->
<script lang="ts">
  let {
    id,
    label,
    value = $bindable(''),
    autocomplete = 'current-password',
    hint = '',
    error = '',
    minlength,
  }: { id: string; label: string; value?: string; autocomplete?: 'current-password' | 'new-password'; hint?: string; error?: string; minlength?: number } = $props();

  let visible = $state(false);
  const describedBy = $derived([hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined);
</script>

<div class="field">
  <label for={id}>{label}</label>
  <div class="pw">
    <input
      {id}
      name={id}
      type={visible ? 'text' : 'password'}
      {autocomplete}
      {minlength}
      maxlength="128"
      required
      spellcheck="false"
      autocapitalize="off"
      bind:value
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
    />
    <button type="button" class="pw__toggle" aria-controls={id} aria-pressed={visible} onclick={() => (visible = !visible)}>
      {#if visible}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12.4 12.4 0 0 1-3 4.2M6.6 6.6A12.6 12.6 0 0 0 2 12c1 2.5 5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
        Ascunde
      {:else}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
        Arată
      {/if}
      <span class="sr-only"> parola</span>
    </button>
  </div>
  {#if hint}<span id={`${id}-hint`} class="field__hint">{hint}</span>{/if}
  {#if error}<span id={`${id}-err`} class="field__err">{error}</span>{/if}
</div>
