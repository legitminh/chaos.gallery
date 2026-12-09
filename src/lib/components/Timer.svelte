<script lang="ts">
  import { onMount } from 'svelte';
  import Control from '../sketch/Control.svelte';

  /** Seconds left (number only), counting down. Pressing it hides or shows the number; the choice is remembered. */
  let { deadline, onexpire }: { deadline: number; onexpire?: () => void } = $props();
  const KEY = 'chaos-library:timer-hidden';
  let hidden = $state(false), now = $state(Date.now()), fired = false;
  try { hidden = localStorage.getItem(KEY) === '1'; } catch { /* unavailable */ }
  const left = $derived(Math.max(0, Math.ceil((deadline - now) / 1000)));
  $effect(() => { void deadline; fired = false; });
  onMount(() => {
    const tick = setInterval(() => {
      now = Date.now();
      if (!fired && now >= deadline) { fired = true; onexpire?.(); }
    }, 200);
    return () => clearInterval(tick);
  });
  function toggle() { hidden = !hidden; try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch { /* unavailable */ } }
</script>

<span class="timer" class:urgent={!hidden && left <= 10}>
  <Control onclick={toggle} aria-label={hidden ? 'show time left' : `${left} seconds left, hide`} title={hidden ? 'show time left' : 'hide time left'}>
    <!-- Same width either way: Keyflow fits shortcuts to button widths, so a narrower button would move them. -->
    <span class="seconds">{#if hidden}<span aria-hidden="true">⏱</span>{:else}{left}{/if}</span>
  </Control>
</span>

<style>
  .seconds { font-variant-numeric: tabular-nums; display: inline-block; width: 3ch; text-align: center; font-weight: 700; }
  .urgent .seconds { color: var(--accent-2); animation: pulse 1s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: .55; } }
</style>
