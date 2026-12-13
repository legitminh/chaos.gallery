<script lang="ts">
  import Control from '../sketch/Control.svelte';
  import Profile from './Profile.svelte';
  import Account from './Account.svelte';
  import { accountsEnabled } from '../account.svelte';

  let { go }: { go: (hash: string) => void } = $props();
</script>

<div class="page home">
  <h1 class="title"><span>chaos</span> <span>gallery</span></h1>
  <p class="muted">write a prompt, sketch the one you get, describe the sketch you get, pass it on. watch it fall apart.</p>

  <Profile />
  {#if accountsEnabled}<Account />{/if}

  <div class="row menu">
    <Control onclick={() => go('#lobby')}>play</Control>
    <Control onclick={() => go('#settings')}>settings</Control>
  </div>
</div>

<style>
  .title { font-size: calc(var(--min-box) * 1.6) !important; letter-spacing: -.02em; margin-top: var(--min-box) !important; }
  .title span:first-child { color: var(--accent-2); display: inline-block; transform: rotate(-4deg); }
  .title span:last-child { display: inline-block; transform: rotate(2deg); }
</style>
