<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { HorizontalSlider } from '@legitminh/keyflow';
  import Control from '../../sketch/Control.svelte';
  import { keyboard, setKeyboard } from '../keyboard.svelte';
  import { audio, playRemote, prepareAudio, setVolume, stopAll, unlockAudio } from '../audio.svelte';
  import { session } from '../../game/session.svelte';

  /** Guess the song, a listener's stage: the artist's notes play here. Listeners only choose the volume. */
  let { status }: { status: string } = $props();
  let volume = $state(keyboard.volume);
  /** Notes sounding now, for a little pulse on screen. */
  let sounding = $state(0), pulse = $state(0);
  const held = new Set<number>();

  function changeVolume(value: number) { setVolume(value); setKeyboard({ volume: value }); }
  // Browsers keep sound off until a tap or key press: any one here turns it on.
  const gesture = () => { if (!audio.running) void unlockAudio(); };

  onMount(() => {
    setVolume(keyboard.volume);
    void prepareAudio();
    session.onnote = (turn, note) => {
      playRemote(turn, note);
      if (note.on) { held.add(note.id); pulse++; } else held.delete(note.id);
      sounding = held.size;
    };
    addEventListener('pointerdown', gesture, true);
    addEventListener('keydown', gesture, true);
    return () => { removeEventListener('pointerdown', gesture, true); removeEventListener('keydown', gesture, true); };
  });
  onDestroy(() => { session.onnote = undefined; stopAll(); });
</script>

<div class="listen">
  <div class="notes" aria-hidden="true">
    {#key pulse}<span class="note" class:on={sounding > 0}>♪</span>{/key}
  </div>
  <p class="waiting" aria-live="polite">{status}</p>
  {#if !audio.running}
    <Control onclick={() => void unlockAudio()}>turn on sound</Control>
  {/if}
  {#if audio.loading}<p class="muted" role="status">loading sounds…</p>{:else if audio.failed}<p class="notice" role="alert">sounds failed to load. reload to try again.</p>{/if}
  <div class="row volume">
    <span>volume {Math.round(volume * 100)}%</span>
    <HorizontalSlider bind:value={volume} min={0} max={1} step={0.05} label="volume" valueText={(value) => `${Math.round(value * 100)} percent`} onchange={changeVolume} />
  </div>
</div>

<style>
  .listen { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--min-box) / 4); padding: 16px; width: 100%; }
  .notes { height: calc(var(--min-box) * 2.4); display: grid; place-items: center; }
  .note { font-size: calc(var(--min-box) * 2); opacity: .25; transition: opacity .2s; }
  .note.on { opacity: 1; color: var(--accent-2); animation: bump .35s ease-out; }
  .waiting { font-size: calc(var(--min-box) * .6); opacity: .7; text-align: center; margin: 0; }
  .volume { width: min(100%, calc(var(--min-box) * 12)); justify-content: center; }
  .volume :global(.keyflow-slider), .volume :global(.slider) { flex: 1 1 auto; min-width: calc(var(--min-box) * 4); }
  @keyframes bump { from { transform: scale(1.5) translateY(-6px); } }
  @media (prefers-reduced-motion: reduce) { .note.on { animation: none; } }
</style>
