<script lang="ts">
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { onDestroy } from 'svelte';
  import { session } from '../game/session.svelte';
  import { composerOf } from '../game/songs';
  import { playRecording, replay, stopReplay } from '../music/audio.svelte';
  import type { Drawing } from '../game/types';

  /** Guess the word, game over: the leaderboard, then every drawing with its word. */
  const shared = $derived(session.shared!);
  const ranked = $derived(Object.entries(shared.scores ?? {})
    .map(([id, score]) => ({ id, score, name: session.player(id)?.name ?? session.gallery.find((item) => item.author === id)?.authorName ?? 'someone who left' }))
    .sort((a, b) => b.score - a.score));
  const top = $derived(ranked[0]?.score ?? 0);
  let leaving = $state(false);
  const songs = $derived(shared.settings.type === 'songs');
  onDestroy(stopReplay);

  function download(drawing: Drawing) {
    if (!drawing.image) return;
    const link = document.createElement('a');
    const extension = drawing.image.startsWith('data:image/webp') ? 'webp' : 'png';
    link.href = drawing.image; link.download = `chaos-gallery-${drawing.turn + 1}-${drawing.word.replace(/\s+/g, '-')}.${extension}`;
    document.body.append(link); link.click(); link.remove();
  }
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>leave lobby</Control>
    <h1>final scores</h1>
  </div>

  <ol class="board">
    {#each ranked as player, index (player.id)}
      <li class:winner={top > 0 && player.score === top} style:--delay={`${index * 120}ms`}>
        <span class="place">{index + 1}</span>
        <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} />
        <span class="name">{player.name}{player.id === session.selfId ? ' (you)' : ''}</span>
        <span class="spacer"></span>
        <strong class="score">{player.score}</strong>
      </li>
    {/each}
  </ol>

  {#if songs}
  <h2>songs</h2>
  {#if session.gallery.length}
    <ol class="songs">
      {#each session.gallery as drawing (drawing.turn)}
        {@const key = `song:${drawing.turn}`}
        {@const composer = composerOf(shared.settings.playlist, drawing.word)}
        <li>
          <strong>{drawing.word}</strong>{#if composer}<span class="muted"> · {composer}</span>{/if}
          <span class="muted">played by {drawing.authorName}</span>
          {#if drawing.notes?.length}<Control onclick={() => replay.key === key ? stopReplay() : playRecording(key, drawing.notes ?? [])}>{replay.key === key ? 'stop' : 'replay'}</Control>
          {:else}<span class="muted">(silent)</span>{/if}
        </li>
      {/each}
    </ol>
  {:else}<p class="muted">no songs this time.</p>{/if}
  {:else}
  <h2>drawings</h2>
  {#if session.gallery.length}
    <div class="gallery">
      {#each session.gallery as drawing (drawing.turn)}
        <figure class="card">
          {#if drawing.image}<img src={drawing.image} alt={`${drawing.authorName}'s drawing of ${drawing.word}`} />
          {:else}<div class="blank muted">(blank)</div>{/if}
          <figcaption>
            <strong>{drawing.word}</strong> <span class="muted">by {drawing.authorName}</span>
            {#if drawing.image}<Control onclick={() => download(drawing)}>download</Control>{/if}
          </figcaption>
        </figure>
      {/each}
    </div>
  {:else}<p class="muted">no drawings this time.</p>{/if}
  {/if}

  <div class="row end">
    {#if session.isHost}
      <Control onclick={() => session.start()}>play again</Control>
      <Control onclick={() => session.backToLobby()}>change settings</Control>
    {:else}<span class="muted">waiting for the host to start again…</span>{/if}
  </div>
</div>

<ConfirmLeave bind:open={leaving} message="leave the lobby?" onconfirm={() => session.leave()} />

<style>
  .board { list-style: none; margin: calc(var(--min-box) / 3) 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .board li { display: flex; align-items: center; gap: .8ch; padding: 4px 12px 4px 4px; border-radius: 999px; font-size: calc(var(--min-box) * .5);
    border: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); animation: rise .5s var(--delay) ease-out both; }
  .board li.winner { background: color-mix(in srgb, var(--accent) 35%, transparent); border-color: var(--accent); font-size: calc(var(--min-box) * .65); }
  .place { width: 2ch; text-align: center; font-weight: 800; opacity: .7; }
  .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .score { font-variant-numeric: tabular-nums; }
  .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 12px; }
  figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  figure img, .blank { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 10px; }
  .blank { display: grid; place-items: center; background: color-mix(in srgb, var(--primary) 6%, var(--background)); }
  figcaption { display: flex; flex-wrap: wrap; align-items: center; gap: .2ch .6ch; }
  .songs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .songs li { display: flex; flex-wrap: wrap; align-items: center; gap: .2ch .8ch; }
  .end { margin-top: var(--min-box); }
  @keyframes rise { from { transform: translateY(16px); opacity: 0; } }
</style>
