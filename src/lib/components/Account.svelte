<script lang="ts">
  import { LineTextBox } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import { account, sendEmailCode, signInWithGoogle, signOut, verifyEmailCode } from '../account.svelte';
  import { session } from '../game/session.svelte';

  let step = $state<'choose' | 'email' | 'code'>('choose'), email = $state(''), code = $state(''), busy = $state(false);
  const validEmail = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try { await action(); } finally { busy = false; }
  }
  const send = () => run(async () => { if (validEmail && await sendEmailCode(email)) { code = ''; step = 'code'; } });
  const verify = () => run(async () => { if (code.trim() && await verifyEmailCode(email, code)) step = 'choose'; });
  /** In a lobby, Google sign-in leaves the page, so it comes back to the same lobby code. */
  const lobby = $derived(session.status === 'joined' ? session.shared?.code : undefined);
  const reset = () => { step = 'choose'; code = ''; account.error = ''; };
</script>

<section class="card account" aria-label="account">
  {#if !account.ready}
    <p class="muted">checking sign-in…</p>
  {:else if account.id}
    <div class="row">
      <span>signed in{account.email ? ` as ${account.email}` : ''}</span>
      <Control onclick={() => run(signOut)} disabled={busy}>sign out</Control>
    </div>
    <p class="muted">your name, avatar and preferences are saved to your account. signing out clears them from this browser.</p>
  {:else if step === 'choose'}
    <p class="muted">sign in to keep your name, avatar and preferences on every device. you can play without it.</p>
    {#if lobby}<p class="muted">google reloads the page and rejoins lobby {lobby}{!session.isHost ? '' : (session.shared?.players.length ?? 0) > 1 ? ' (another player takes over as host)' : ', but you are alone, so the lobby closes'}. email keeps you here.</p>{/if}
    <div class="row">
      <Control onclick={() => run(() => signInWithGoogle(lobby))} disabled={busy}>sign in with google</Control>
      <Control onclick={() => { account.error = ''; step = 'email'; }} disabled={busy}>sign in with email</Control>
    </div>
  {:else if step === 'email'}
    <div class="row">
      <span class="pair"><span class="stream-label">email</span>
        <LineTextBox bind:value={email} label="email" placeholder="you@example.com" maxlength={254} inputmode="email" autocomplete="email" onexit={(_, reason) => { if (reason !== 'outside' && validEmail) void send(); }} />
      </span>
      <Control onclick={send} disabled={busy || !validEmail}>{busy ? 'sending…' : 'send code'}</Control>
      <Control onclick={reset} disabled={busy}>cancel</Control>
    </div>
  {:else}
    <p class="muted">we emailed a code to {email.trim()}. enter it here.</p>
    <div class="row">
      <span class="pair"><span class="stream-label">code</span>
        <LineTextBox bind:value={code} label="sign-in code" placeholder="123456" maxlength={12} inputmode="numeric" autocomplete="one-time-code" onexit={(_, reason) => { if (reason !== 'outside' && code.trim()) void verify(); }} />
      </span>
      <Control onclick={verify} disabled={busy || !code.trim()}>{busy ? 'checking…' : 'sign in'}</Control>
      <Control onclick={send} disabled={busy}>resend</Control>
      <Control onclick={reset} disabled={busy}>use another email</Control>
    </div>
  {/if}
  {#if account.error}<p class="notice" role="alert">{account.error}</p>{/if}
</section>

<style>
  .account { margin: calc(var(--min-box) / 2) 0; }
</style>
