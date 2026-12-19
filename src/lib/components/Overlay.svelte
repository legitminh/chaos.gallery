<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { InputFrame, create_input_frame, input_frame_manager } from '@legitminh/keyflow';

  /** A page over the page: its own input frame, so only its controls respond until it closes. */
  let { open = $bindable(false), label, wide = false, detached = false, children }: { open?: boolean; label: string; wide?: boolean; detached?: boolean; children: Snippet } = $props();
  /** Lives on <body>: wide pages, and small pages opened from inside styled text (so they inherit none of it). */
  const onBody = $derived(wide || detached);
  const frame = create_input_frame({ name: untrack(() => label) });
  let pushed = false, opener: HTMLElement | null = null;
  $effect(() => {
    if (open && !pushed) { opener = document.activeElement as HTMLElement | null; input_frame_manager.push(frame); pushed = true; }
    else if (!open && pushed) {
      frame.deactivate(); pushed = false;
      // Back where we came from: focus the control that opened this page.
      const target = opener; opener = null;
      if (target?.isConnected) requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  });
  onDestroy(() => { if (pushed) frame.deactivate(); frame.dispose(); });
  /** Wide pages may open from a menu page, which lives on <body>: move there too, so nothing clips or covers them. */
  function portal(node: HTMLElement, enabled: boolean) {
    if (enabled) document.body.append(node);
    return { destroy() { if (enabled) node.remove(); } };
  }
</script>

<InputFrame {frame}>
  {#if open}
    <div class="overlay" class:above={onBody} role="dialog" aria-modal="true" aria-label={label} use:portal={onBody}>
      <div class="card" class:wide class:page={wide}>{@render children()}</div>
    </div>
  {/if}
</InputFrame>

<style>
  .overlay.above { z-index: 1100; }
  /* A full page over the page: as wide as a page, scrolling on its own. */
  .card.wide { width: min(100%, var(--page-max-width)); padding: calc(var(--min-box) / 3) max(12px, calc(var(--min-box) / 3)); max-height: calc(100dvh - 32px); overflow-y: auto; overscroll-behavior: contain; }
</style>
