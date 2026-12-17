<script lang="ts">
  import Overlay from './Overlay.svelte';
  import Control from '../sketch/Control.svelte';
  import { session } from '../game/session.svelte';
  let { open = $bindable(false), message = 'leave the game? your seat will be skipped from now on.', onconfirm }: { open?: boolean; message?: string; onconfirm: () => void } = $props();
  /** The host can end the game and keep the lobby, with everyone in it. */
  const host = $derived(session.isHost);
  const others = $derived((session.shared?.players.length ?? 1) > 1);
</script>

<Overlay bind:open label="leave game">
  {#if host}
    <h2>exit game?</h2>
    <p>go back to the game configuration{others ? ' with everyone' : ''}, or exit the lobby{others ? ' and let the next player host' : ''}.</p>
    <div class="row">
      <Control onclick={() => { open = false; session.backToLobby(); }}>game configuration</Control>
      <Control onclick={() => { open = false; onconfirm(); }}>exit lobby</Control>
      <Control keys="esc" onclick={() => open = false}>cancel</Control>
    </div>
  {:else}
    <h2>leave?</h2>
    <p>{message}</p>
    <div class="row">
      <Control onclick={() => { open = false; onconfirm(); }}>leave</Control>
      <Control keys="esc" onclick={() => open = false}>cancel</Control>
    </div>
  {/if}
</Overlay>
