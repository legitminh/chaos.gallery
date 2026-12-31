<script lang="ts">
  import { onMount } from 'svelte';
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';

  /** A flipbook: plays the frames in a loop. */
  let { frames, frameMs = 250 }: { frames: string[]; frameMs?: number } = $props();
  let index = $state(0), playing = $state(true);
  const t = $derived(localized({
    en: { frameOf: 'frame {n} of {total}', pause: 'pause', play: 'play', frame: 'frame {n}/{total}' },
    vi: { frameOf: 'khung {n} trên {total}', pause: 'tạm dừng', play: 'phát', frame: 'khung {n}/{total}' },
    zh: { frameOf: '第 {n} 帧，共 {total} 帧', pause: '暂停', play: '播放', frame: '第 {n}/{total} 帧' },
    'zh-Hant': { frameOf: '第 {n} 幀，共 {total} 幀', pause: '暫停', play: '播放', frame: '第 {n}/{total} 幀' }
  }));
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
    <img src={current} alt={say(t.frameOf, { n: Math.min(index, frames.length - 1) + 1, total: frames.length })} />
    <figcaption class="row">
      <Control onclick={() => playing = !playing} aria-pressed={playing}>{playing ? t.pause : t.play}</Control>
      <span class="muted">{say(t.frame, { n: Math.min(index, frames.length - 1) + 1, total: frames.length })}</span>
    </figcaption>
  </figure>
{/if}

<style>
  .flipbook { margin: 0 0 calc(var(--min-box) / 3); }
  img { display: block; width: 100%; max-width: 600px; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / .15); }
</style>
