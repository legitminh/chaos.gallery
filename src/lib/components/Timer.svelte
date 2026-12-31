<script lang="ts">
  import { onMount } from 'svelte';
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';

  /** Seconds left (number only), counting down. Pressing it hides or shows the number; the choice is remembered. */
  let { deadline, onexpire }: { deadline: number; onexpire?: () => void } = $props();
  const KEY = 'chaos-gallery:timer-hidden';
  let hidden = $state(false), now = $state(Date.now()), fired = false;
  try { hidden = localStorage.getItem(KEY) === '1'; } catch { /* unavailable */ }
  const t = $derived(localized({
    en: { show: 'show time left', hide: 'hide time left', left: '{seconds} seconds left, hide' },
    vi: { show: 'hiện thời gian còn lại', hide: 'ẩn thời gian còn lại', left: 'còn {seconds} giây, ẩn' },
    zh: { show: '显示剩余时间', hide: '隐藏剩余时间', left: '还剩 {seconds} 秒，点击隐藏' },
    'zh-Hant': { show: '顯示剩餘時間', hide: '隱藏剩餘時間', left: '還剩 {seconds} 秒，點擊隱藏' }
  }));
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
  <Control onclick={toggle} aria-label={hidden ? t.show : say(t.left, { seconds: left })} title={hidden ? t.show : t.hide}>
    <!-- Same width either way: Keyflow fits shortcuts to button widths, so a narrower button would move them. -->
    <span class="seconds">{#if hidden}<span aria-hidden="true">⏱</span>{:else}{left}{/if}</span>
  </Control>
</span>

<style>
  .seconds { font-variant-numeric: tabular-nums; display: inline-block; width: 3ch; text-align: center; font-weight: 700; }
  .urgent .seconds { color: var(--accent-2); animation: pulse 1s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: .55; } }
</style>
