<script lang="ts">
  import { LineTextBox } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import { profile, saveProfile, avatarFromFile } from '../profile.svelte';
  import { session } from '../game/session.svelte';
  import { syncProfile } from '../account.svelte';

  /** The player's name and avatar. Changes save in this browser, reach the lobby at once, and sync to the account. */
  let picker = $state<HTMLInputElement>(), error = $state('');

  function changed() { saveProfile(); session.updateProfile(); syncProfile(); }
  async function pick(file: File) {
    error = '';
    try { profile.avatar = await avatarFromFile(file); changed(); } catch { error = 'that file is not an image this browser can read.'; }
  }
</script>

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
<input class="visually-hidden" type="file" accept="image/*" tabindex="-1" aria-label="avatar image" bind:this={picker}
  onchange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void pick(file); }} />

<style>
  .profile { display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 3); align-items: center; margin: calc(var(--min-box) / 2) 0; }
</style>
