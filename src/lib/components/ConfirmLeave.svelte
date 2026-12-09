<script lang="ts">
  import Overlay from './Overlay.svelte';
  import Control from '../sketch/Control.svelte';
  let { open = $bindable(false), message = 'leave the game? your seat will be skipped from now on.', onconfirm }: { open?: boolean; message?: string; onconfirm: () => void } = $props();
</script>

<Overlay bind:open label="leave game">
  <h2>leave?</h2>
  <p>{message}</p>
  <div class="row">
    <Control onclick={() => { open = false; onconfirm(); }}>leave</Control>
    <Control keys="esc" onclick={() => open = false}>cancel</Control>
  </div>
</Overlay>
