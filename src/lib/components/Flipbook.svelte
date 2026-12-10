<script lang="ts">
  import { onMount } from 'svelte';
  import Control from '../sketch/Control.svelte';

  /** A flipbook: plays the frames in a loop. */
  let { frames, frameMs = 250 }: { frames: string[]; frameMs?: number } = $props();
  let index = $state(0), playing = $state(true);
  onMount(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) playing = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => { if (playing && frames.length) index = (index + 1) % frames.length; timer = setTimeout(step, Math.max(40, frameMs)); };
    timer = setTimeout(step, Math.max(40, frameMs));
    return () => clearTimeout(timer);
  });
  const current = $derived(frames[Math.min(index, frames.length - 1)]);
</script>

{#if frames.length}
  <figure class="flipbook">
    <img src={current} alt={`frame ${Math.min(index, frames.length - 1) + 1} of ${frames.length}`} />
    <figcaption class="row">
      <Control onclick={() => playing = !playing} aria-pressed={playing}>{playing ? 'pause' : 'play'}</Control>
      <span class="muted">frame {Math.min(index, frames.length - 1) + 1}/{frames.length}</span>
    </figcaption>
  </figure>
{/if}

<style>
  .flipbook { margin: 0 0 calc(var(--min-box) / 3); }
  img { display: block; width: 100%; max-width: 600px; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / .15); }
</style>
