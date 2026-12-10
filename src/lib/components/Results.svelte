<script lang="ts">
  import { onMount } from 'svelte';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import StreamChat from './StreamChat.svelte';
  import Flipbook from './Flipbook.svelte';
  import ExportButtons from './ExportButtons.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import type { Entry, VoteCategory, Winner } from '../game/types';

  /** The grand reveal: a drumroll per category, then the winners with confetti, then a recap. */
  let { winners }: { winners: Partial<Record<VoteCategory, Winner[]>> } = $props();
  const categories = (['art', 'prompt'] as VoteCategory[]).filter((category) => winners[category]);
  const titles: Record<VoteCategory, string> = { art: 'best art', prompt: 'best prompt' };
  let stage = $state(0), drumroll = $state(true), leaving = $state(false), viewing = $state<number>();
  let confetti = $state<HTMLCanvasElement>();
  const current = $derived(categories[stage]);
  const done = $derived(stage >= categories.length);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function play() {
    clearTimeout(timer);
    if (done) return;
    drumroll = true;
    timer = setTimeout(() => {
      drumroll = false;
      if (winners[current!]?.length) burst();
      timer = setTimeout(next, 5000);
    }, 2600);
  }
  function next() { stage++; play(); }
  function skip() { clearTimeout(timer); stage = categories.length; }
  onMount(() => { play(); return () => clearTimeout(timer); });

  // ------------------------------------------------------------------ confetti
  function burst() {
    const canvas = confetti;
    if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = canvas.getContext('2d')!, ratio = devicePixelRatio || 1;
    canvas.width = innerWidth * ratio; canvas.height = innerHeight * ratio;
    const colors = ['#ffbe0b', '#fb5607', '#ff006e', '#8338ec', '#3a86ff', '#06d6a0'];
    const pieces = Array.from({ length: 220 }, (_, i) => ({
      x: canvas.width * (i % 2 ? 0.15 : 0.85), y: canvas.height * 0.75,
      vx: (i % 2 ? 1 : -1) * (4 + Math.random() * 9) * ratio, vy: -(14 + Math.random() * 14) * ratio,
      size: (5 + Math.random() * 7) * ratio, spin: Math.random() * 6, color: colors[i % colors.length]
    }));
    const start = performance.now();
    const frame = (now: number) => {
      const t = now - start;
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const piece of pieces) {
        piece.vy += 0.45 * ratio; piece.vx *= 0.99; piece.x += piece.vx; piece.y += piece.vy; piece.spin += 0.2;
        context.save(); context.translate(piece.x, piece.y); context.rotate(piece.spin);
        context.fillStyle = piece.color; context.globalAlpha = Math.max(0, 1 - t / 4200);
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2); context.restore();
      }
      if (t < 4200) requestAnimationFrame(frame); else context.clearRect(0, 0, canvas.width, canvas.height);
    };
    requestAnimationFrame(frame);
  }

  const streams = $derived(session.streams.map((list) => list.filter((entry): entry is Entry => !!entry)));
</script>

<canvas class="confetti" bind:this={confetti} aria-hidden="true"></canvas>

{#if !done && current}
  <div class="stage" aria-live="polite">
    <p class="kicker">and the award for</p>
    <h1 class="award">{titles[current]}</h1>
    {#if drumroll}
      <div class="drum" aria-label="drumroll"><span></span><span></span><span></span></div>
    {:else if !winners[current]?.length}
      <p class="none">nobody voted. everyone loses!</p>
    {:else}
      <div class="winners">
        {#each winners[current]! as winner, index (winner.key)}
          {@const entry = session.entry(winner.key)}
          {#if entry}
            <figure class="winner" style:--delay={`${index * 180}ms`}>
              {#if entry.kind === 'sketch'}<img src={entry.image} alt={`winning sketch by ${entry.authorName}`} />
              {:else}<blockquote>“{entry.text}”</blockquote>{/if}
              <figcaption><Avatar id={entry.author} name={entry.authorName} src={session.avatars[entry.author]} /> <strong>{entry.authorName}</strong>
                <span class="muted">· {winner.votes} {winner.votes === 1 ? 'vote' : 'votes'}</span></figcaption>
            </figure>
          {/if}
        {/each}
      </div>
    {/if}
    <div class="row skip">
      {#if !drumroll}<Control onclick={next}>next</Control>{/if}
      <Control onclick={skip}>skip to recap</Control>
    </div>
  </div>
{:else}
  <div class="page">
    <div class="toolbar">
      <Control keys="esc" onclick={() => leaving = true}>leave lobby</Control>
      <h1>that's a wrap</h1>
    </div>
    {#if categories.length}
      <div class="recap">
        {#each categories as category (category)}
          <section class="card">
            <h2>{titles[category]}</h2>
            {#each winners[category] ?? [] as winner (winner.key)}
              {@const entry = session.entry(winner.key)}
              {#if entry}
                <div class="row">
                  <Avatar id={entry.author} name={entry.authorName} src={session.avatars[entry.author]} />
                  <strong>{entry.authorName}</strong>
                  {#if entry.kind === 'text'}<span>“{entry.text}”</span>{/if}
                </div>
                {#if entry.kind === 'sketch'}<img class="thumb" src={entry.image} alt="" />{/if}
              {/if}
            {:else}<p class="muted">no votes</p>{/each}
          </section>
        {/each}
      </div>
    {/if}

    <h2>streams</h2>
    {#each streams as list, index (index)}
      <section class="stream">
        <div class="row">
          <strong>{list[0]?.authorName ?? 'someone'}'s {session.shared?.settings.pattern === 'texts' ? 'story' : 'stream'}</strong>
          <Control onclick={() => viewing = viewing === index ? undefined : index} aria-pressed={viewing === index}>{viewing === index ? 'hide' : 'view'}</Control>
          <ExportButtons entries={list} />
        </div>
        {#if viewing === index}
          {#if session.shared?.settings.animation}<Flipbook frames={list.filter((entry) => entry.kind === 'sketch' && entry.image).map((entry) => entry.image!)} frameMs={session.shared.settings.frameMs} />{/if}
          <StreamChat entries={list} autoscroll={false} />
        {/if}
      </section>
    {/each}

    <div class="row end">
      {#if session.isHost}
        <Control onclick={() => session.start()}>play again</Control>
        <Control onclick={() => session.backToLobby()}>change settings</Control>
      {:else}<span class="muted">waiting for the host to start again…</span>{/if}
    </div>
  </div>
{/if}

<ConfirmLeave bind:open={leaving} message="leave the lobby?" onconfirm={() => session.leave()} />

<style>
  .confetti { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 40; }
  .stage { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px 16px; gap: 12px;
    background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 60%); }
  .kicker { margin: 0; letter-spacing: .3em; text-transform: lowercase; opacity: .7; animation: rise .6s ease-out both; }
  .award { margin: 0; font-size: clamp(36px, calc(var(--min-box) * 1.6), 96px); font-weight: 800; letter-spacing: -.02em;
    background: linear-gradient(90deg, var(--accent), var(--accent-2), #ff006e, var(--accent)); background-size: 300% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent; animation: rise .7s .15s ease-out both, shimmer 3s linear infinite; }
  .drum { display: flex; gap: 12px; height: 60px; align-items: flex-end; margin: 24px 0; }
  .drum span { width: 14px; height: 100%; border-radius: 7px; background: var(--primary); animation: drum .35s ease-in-out infinite alternate; }
  .drum span:nth-child(2) { animation-delay: .12s; } .drum span:nth-child(3) { animation-delay: .24s; }
  .winners { display: flex; flex-wrap: wrap; justify-content: center; gap: 24px; }
  .winner { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; animation: crown .9s var(--delay) cubic-bezier(.2, 1.6, .4, 1) both; }
  .winner img { width: min(86vw, 520px); aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 18px;
    box-shadow: 0 0 0 6px var(--accent), 0 30px 80px rgb(0 0 0 / .35); }
  blockquote { margin: 0; max-width: 18ch; font-size: clamp(28px, calc(var(--min-box) * 1.1), 64px); font-weight: 800; overflow-wrap: anywhere; }
  figcaption { display: flex; align-items: center; gap: .6ch; font-size: calc(var(--min-box) * .5); }
  .none { font-size: calc(var(--min-box) * .6); }
  .skip { margin-top: 24px; }
  h1 { margin: 0 0 0 .5ch; }
  .recap { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; }
  .thumb { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 10px; }
  .stream { border-bottom: 1px solid color-mix(in srgb, var(--tertiary) 40%, transparent); padding: 6px 0; }
  .end { margin-top: var(--min-box); }
  @keyframes rise { from { transform: translateY(20px); opacity: 0; } }
  @keyframes shimmer { to { background-position: 300% 0; } }
  @keyframes drum { from { transform: scaleY(.3); } to { transform: scaleY(1); } }
  @keyframes crown { from { transform: scale(.2) rotate(-8deg); opacity: 0; } }
</style>
