<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { InputFrame, create_input_frame, input_frame_manager } from '@legitminh/keyflow';

  /** A page over the page: its own input frame, so only its controls respond until it closes. */
  let { open = $bindable(false), label, children }: { open?: boolean; label: string; children: Snippet } = $props();
  const frame = create_input_frame({ name: untrack(() => label) });
  let pushed = false;
  $effect(() => {
    if (open && !pushed) { input_frame_manager.push(frame); pushed = true; }
    else if (!open && pushed) { frame.deactivate(); pushed = false; }
  });
  onDestroy(() => { if (pushed) frame.deactivate(); frame.dispose(); });
</script>

<InputFrame {frame}>
  {#if open}
    <div class="overlay" role="dialog" aria-modal="true" aria-label={label}>
      <div class="card">{@render children()}</div>
    </div>
  {/if}
</InputFrame>
