<script lang="ts">
  import { LineTextBox } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import Account from './Account.svelte';
  import { profile, saveProfile, avatarFromFile } from '../profile.svelte';
  import { session } from '../game/session.svelte';
  import { accountsEnabled, syncProfile } from '../account.svelte';

  let { go }: { go: (hash: string) => void } = $props();
  let picker = $state<HTMLInputElement>(), error = $state('');

  function changed() { saveProfile(); session.updateProfile(); syncProfile(); }
  async function pick(file: File) {
    error = '';
    try { profile.avatar = await avatarFromFile(file); changed(); } catch { error = 'that file is not an image this browser can read.'; }
  }
</script>

<div class="page home">
  <h1 class="title"><span>chaos</span> <span>gallery</span></h1>
  <p class="muted">write a prompt, sketch the one you get, describe the sketch you get, pass it on. watch it fall apart.</p>

  <section class="card profile" aria-label="profile">
    <Avatar id={profile.name || 'you'} name={profile.name || '?'} src={profile.avatar} size={2} />
    <div class="stack">
      <span class="pair"><span class="stream-label">name</span>
        <LineTextBox bind:value={profile.name} label="username" placeholder="anonymous" maxlength={24} oninput={changed} onexit={changed} />
      </span>
      <div class="row">
        <Control onclick={() => picker?.click()}>{profile.avatar ? 'change avatar' : 'upload avatar'}</Control>
        {#if profile.avatar}<Control onclick={() => { profile.avatar = undefined; changed(); }}>remove avatar</Control>{/if}
      </div>
      {#if error}<p class="notice" role="alert">{error}</p>{/if}
    </div>
  </section>
  {#if accountsEnabled}<Account />{/if}

  <div class="row menu">
    <Control onclick={() => go('#lobby')}>play</Control>
    <Control onclick={() => go('#settings')}>settings</Control>
  </div>
</div>
<input class="visually-hidden" type="file" accept="image/*" tabindex="-1" aria-label="avatar image" bind:this={picker}
  onchange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void pick(file); }} />

<style>
  .title { font-size: calc(var(--min-box) * 1.6) !important; letter-spacing: -.02em; margin-top: var(--min-box) !important; }
  .title span:first-child { color: var(--accent-2); display: inline-block; transform: rotate(-4deg); }
  .title span:last-child { display: inline-block; transform: rotate(2deg); }
  .profile { display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 3); align-items: center; margin: calc(var(--min-box) / 2) 0; }
</style>
