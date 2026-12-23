<script lang="ts">
  import { ExitButton } from '@legitminh/keyflow';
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
    <p>return to the lobby{others ? ' with everyone' : ''}, or exit the lobby{others ? ' and let the next player host' : ''}.</p>
    <div class="row">
      <Control onclick={() => { open = false; session.backToLobby(); }}>return to lobby</Control>
      <Control onclick={() => { open = false; onconfirm(); }}>exit lobby</Control>
      <ExitButton label="cancel" on_close={() => open = false} />
    </div>
  {:else}
    <h2>leave?</h2>
    <p>{message}</p>
    <div class="row">
      <Control onclick={() => { open = false; onconfirm(); }}>leave</Control>
      <ExitButton label="cancel" on_close={() => open = false} />
    </div>
  {/if}
</Overlay>
