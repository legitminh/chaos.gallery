<script lang="ts">
  import Control from '../sketch/Control.svelte';
  import { exportAnimation, exportGif, exportZip } from '../game/export';
  import { session } from '../game/session.svelte';
  import type { Entry } from '../game/types';

  let { entries }: { entries: Entry[] } = $props();
  let busy = $state(''), error = $state('');
  const animation = $derived(!!session.shared?.settings.animation);
  async function run(kind: 'gif' | 'zip' | 'animation') {
    busy = kind; error = '';
    try {
      if (kind === 'animation') await exportAnimation(entries, session.shared?.settings.frameMs ?? 250);
      else await (kind === 'gif' ? exportGif : exportZip)(entries, $state.snapshot(session.avatars));
    }
    catch (cause) { console.error(cause); error = 'export failed.'; }
    finally { busy = ''; }
  }
</script>

<span class="pair">
  {#if animation}<Control onclick={() => void run('animation')} disabled={!!busy}>{busy === 'animation' ? 'making flipbook…' : 'export flipbook'}</Control>{/if}
  <Control onclick={() => void run('gif')} disabled={!!busy}>{busy === 'gif' ? 'making gif…' : 'export gif'}</Control>
  <Control onclick={() => void run('zip')} disabled={!!busy}>{busy === 'zip' ? 'zipping…' : 'export zip'}</Control>
  {#if error}<span class="notice" role="alert">{error}</span>{/if}
</span>
