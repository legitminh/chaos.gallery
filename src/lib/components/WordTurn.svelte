<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import type { VisualEditor } from 'visual.editor';
  import Control from '../sketch/Control.svelte';
  import SketchCanvas from '../sketch/SketchCanvas.svelte';
  import Timer from './Timer.svelte';
  import Avatar from './Avatar.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import WordChat from './WordChat.svelte';
  import SongPlay from '../music/ui/SongPlay.svelte';
  import SongListen from '../music/ui/SongListen.svelte';
  import { playRecording, replay, stopReplay } from '../music/audio.svelte';
  import { composerOf } from '../game/songs';
  import { session } from '../game/session.svelte';
  import { newSketch, sketchDataUrl, sketchPreviewUrl, hasInk } from '../game/images';
  import type { Phase } from '../game/types';

  type TurnPhase = Extract<Phase, { name: 'choose' | 'draw' | 'turnEnd' }>;
  /** One guess-the-word turn, from picking the word to showing it. Mounted once per turn. */
  let { phase }: { phase: TurnPhase } = $props();

  const shared = $derived(session.shared!);
  const turn = untrack(() => phase.turn);
  const artist = $derived(phase.artist === session.selfId);
  const artistName = $derived(session.player(phase.artist)?.name ?? 'someone');
  const localDeadline = $derived(session.local(phase.deadline));
  const drawing = $derived(artist && phase.name === 'draw');
  /** Guess the song: the artist plays the word (a song title) instead of drawing it. */
  const songs = untrack(() => session.shared?.settings.type === 'songs');
  const verb = songs ? 'playing' : 'drawing';
  const choices = $derived(session.choices?.turn === turn ? session.choices.words : []);
  const word = $derived(session.word?.turn === turn ? session.word.word : '');
  const frame = $derived(session.frame?.turn === turn ? session.frame.image : undefined);
  const finished = $derived(session.gallery.find((item) => item.turn === turn));
  const guessers = $derived(shared.players.filter((player) => player.id !== phase.artist));
  const guessedCount = $derived(guessers.filter((player) => shared.guessed?.[player.id] !== undefined).length);
  const myPoints = $derived(shared.guessed?.[session.selfId]);
  const standings = $derived([...shared.players].sort((a, b) => (shared.scores?.[b.id] ?? 0) - (shared.scores?.[a.id] ?? 0)));
  let leaving = $state(false);

  // ------------------------------------------------------------------ the artist's canvas
  let editor = $state.raw<VisualEditor>();
  $effect(() => {
    if (drawing && !editor && !songs) untrack(() => { editor = newSketch(shared.settings.canvasWidth, shared.settings.canvasHeight); });
  });
  // While drawing, send a small preview about once a second whenever the picture changed.
  $effect(() => {
    const current = editor;
    if (!drawing || !current) return;
    let dirty = true, busy = false;
    const off = current.on((change) => { if (change === 'history' || change === 'content') dirty = true; });
    const timer = setInterval(() => {
      if (!dirty || busy) return;
      dirty = false; busy = true;
      try { session.sendFrame(turn, sketchPreviewUrl(current)); } finally { busy = false; }
    }, 1000);
    return () => { off(); clearInterval(timer); };
  });
  let sent = false;
  function sendFinal() {
    if (sent || !editor || phase.artist !== session.selfId) return;
    sent = true;
    if (editor.transform) editor.commitTransformSession(false);
    session.sendDrawing(turn, hasInk(editor) ? sketchDataUrl(editor) : undefined);
  }
  $effect(() => { if (phase.name === 'turnEnd') untrack(sendFinal); });
  onDestroy(sendFinal);

  // ------------------------------------------------------------------ chat ticker (artist)
  const ticker = $derived(session.chat.slice(-24));
  const composer = $derived(songs ? composerOf(shared.settings.playlist, phase.name === 'turnEnd' ? phase.word : word) : undefined);
  onDestroy(stopReplay);
</script>

{#snippet leave()}<Control keys="esc" onclick={() => leaving = true}>leave</Control>{/snippet}
{#snippet timer()}<Timer deadline={localDeadline} />{/snippet}
{#snippet tickerBar()}
  <div class="ticker" aria-label="chat" aria-live="polite">
    <div class="ticker-items">
      {#each ticker as line (line.id)}
        <span class={`tick ${line.kind}`} class:inner={line.inner}>{#if line.kind === 'chat'}<strong class="who">{line.name}</strong>{/if}{line.text}</span>
      {/each}
    </div>
  </div>
{/snippet}
{#snippet guessedStatus()}<span class="muted status" role="status">{guessedCount}/{guessers.length} guessed</span>{/snippet}
{#snippet turnLabel()}<span class="muted turn-label">turn {turn + 1}/{phase.total}</span>{/snippet}

{#snippet hint()}
  {#if phase.name === 'draw'}
    {@const shown = new Map(phase.hint.shown)}
    {#if phase.hint.length !== undefined}
      <span class="slots" role="img" aria-label={`${phase.hint.length} characters: ${Array.from({ length: phase.hint.length }, (_, i) => shown.get(i) ?? 'blank').join(', ')}`}>
        {#each Array.from({ length: phase.hint.length }) as _, index (index)}
          {@const char = shown.get(index)}
          <span class="slot" class:revealed={char !== undefined}>{char === undefined ? '' : char === ' ' ? '_' : char}</span>
        {/each}
      </span>
      <span class="muted count">{phase.hint.length}</span>
    {:else if phase.hint.shown.length}
      <span class="loose">… {phase.hint.shown.map(([, char]) => char === ' ' ? '_' : char).join(' … ')} …</span>
    {:else}<span class="muted">guess the {songs ? 'song' : 'word'}</span>{/if}
  {/if}
{/snippet}

{#snippet scoreboard()}
  <ol class="scores" aria-label="scores">
    {#each standings as player (player.id)}
      {@const points = shared.guessed?.[player.id]}
      <li class:guessed={points !== undefined} class:me={player.id === session.selfId}>
        <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} size={0.7} />
        <span class="name">{player.name}</span>
        {#if player.id === phase.artist}<span class="tag">{verb}</span>{/if}
        <span class="spacer"></span>
        {#if points !== undefined}<span class="gain">+{points}</span>{/if}
        <strong class="score">{shared.scores?.[player.id] ?? 0}</strong>
      </li>
    {/each}
  </ol>
{/snippet}

{#if drawing && songs}
  <SongPlay title={word} {composer} onnote={(note) => session.sendNote(turn, note)}>
    {#snippet leading()}{@render leave()}{@render timer()}{/snippet}
    {#snippet trailing()}{@render guessedStatus()}{@render turnLabel()}{/snippet}
    {#snippet chat()}<div class="ticker-row">{@render tickerBar()}</div>{/snippet}
  </SongPlay>
{:else if drawing && editor}
  <div class="sketch-round">
    <div class="prompt">
      <span class="word-line"><span class="muted">draw</span> <strong class="word">{word}</strong></span>
      {@render tickerBar()}
    </div>
    <SketchCanvas {editor} slots={shared.settings.brushSlots}>
      {#snippet leading()}{@render leave()}{/snippet}
      {#snippet steady()}{@render timer()}{/snippet}
      {#snippet trailing()}{@render guessedStatus()}{@render turnLabel()}{/snippet}
    </SketchCanvas>
  </div>
{:else if phase.name === 'choose' && artist}
  <div class="page">
    <div class="toolbar">{@render leave()}{@render timer()}{@render turnLabel()}</div>
    <h1>{songs ? 'pick a song to play' : 'pick a word to draw'}</h1>
    {#if choices.length}
      <div class="row choices">
        {#each choices as choice, index (choice)}
          {@const by = songs ? composerOf(shared.settings.playlist, choice) : undefined}
          <Control onclick={() => session.chooseWord(turn, index)}>{choice}{#if by}<span class="muted by"> · {by}</span>{/if}</Control>
        {/each}
      </div>
      <p class="muted">time runs out and one is picked for you.</p>
    {:else}<p class="muted" aria-live="polite">getting words…</p>{/if}
  </div>
{:else if phase.name === 'turnEnd'}
  <div class="page">
    <div class="toolbar">{@render leave()}{@render timer()}{@render turnLabel()}</div>
    <p class="kicker">{artistName}{artist ? ' (you)' : ''} {songs ? 'played' : 'drew'}</p>
    <h1 class="reveal-word">{phase.word || 'nothing (the turn was skipped)'}</h1>
    {#if composer}<p class="muted composer-line">{composer}</p>{/if}
    {#if songs && finished?.notes?.length}
      {@const key = `turn:${turn}`}
      <div class="row"><Control onclick={() => replay.key === key ? stopReplay() : playRecording(key, finished.notes ?? [])}>{replay.key === key ? 'stop' : 'replay'}</Control></div>
    {:else if !songs && (finished?.image ?? frame)}<img class="picture" src={finished?.image ?? frame} alt={`drawing of ${phase.word}`} />{/if}
    {@render scoreboard()}
  </div>
{:else}
  <div class="guess-round">
    <div class="toolbar">
      {@render leave()}{@render timer()}
      <span class="hint">{@render hint()}</span>
      <span class="spacer"></span>
      {@render turnLabel()}
    </div>
    <div class="guess-body">
      <div class="stage">
        {#if songs}
          <SongListen status={phase.name === 'choose' ? `${artistName} is picking a song…` : `${artistName} is playing…`} />
        {:else if phase.name === 'choose'}
          <p class="waiting" aria-live="polite">{artistName} is picking a word…</p>
        {:else if frame}
          <img class="picture live" src={frame} alt={`${artistName}'s drawing in progress`} />
        {:else}<p class="waiting" aria-live="polite">{artistName} is drawing…</p>{/if}
      </div>
      <div class="side">
        {#if myPoints !== undefined}<p class="got-it" role="status">you got it! +{myPoints}</p>{/if}
        {@render scoreboard()}
        <WordChat placeholder={myPoints !== undefined ? 'chat with those who know' : 'type your guess'} autofocus={phase.name === 'draw'} />
      </div>
    </div>
  </div>
{/if}

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .sketch-round { display: flex; flex-direction: column; height: 100dvh; }
  .prompt { display: flex; align-items: baseline; gap: 0; padding: 4px max(16px, calc(var(--min-box) / 3)); font-size: calc(var(--min-box) * .7); min-width: 0; }
  .word-line { flex: none; white-space: nowrap; padding-right: .6ch; }
  .word { letter-spacing: .02em; }
  /* The chat ticker: newest on the right, older lines slide left and fade out over 2 boxes before the word. */
  .ticker { flex: 1 1 0; min-width: 0; overflow: hidden; display: flex; justify-content: flex-end; font-size: calc(var(--min-box) * .45);
    -webkit-mask-image: linear-gradient(to right, transparent, #000 calc(var(--min-box) * 2)); mask-image: linear-gradient(to right, transparent, #000 calc(var(--min-box) * 2)); }
  .ticker-items { display: flex; flex: none; gap: 1.2ch; white-space: nowrap; }
  .tick { animation: slide .3s ease-out; }
  .who { margin-right: .6ch; }
  .tick.correct, .tick.inner { color: #2b9348; font-weight: 700; }
  .tick.system { opacity: .6; font-style: italic; }
  .tick.close { color: var(--accent-2); }
  .ticker-row { display: flex; padding: 2px max(8px, calc(var(--min-box) / 4)); }
  .by { font-size: .8em; }
  .composer-line { margin: 0 !important; }
  .status, .turn-label { padding-inline: .5ch; white-space: nowrap; }

  .kicker { margin-top: calc(var(--min-box) / 2) !important; opacity: .7; }
  .reveal-word { font-size: clamp(32px, calc(var(--min-box) * 1.4), 88px) !important; margin-top: 0 !important; overflow-wrap: anywhere; animation: pop .5s cubic-bezier(.2, 1.5, .4, 1); }
  .picture { display: block; width: 100%; max-height: 60dvh; object-fit: contain; background: #fff; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / .15); margin: calc(var(--min-box) / 4) 0; }

  .guess-round { display: flex; flex-direction: column; height: 100dvh; padding: 0 max(16px, calc(var(--min-box) / 3)); }
  .hint { display: inline-flex; align-items: center; gap: .6ch; min-width: 0; padding-inline: .5ch; font-size: calc(var(--min-box) * .55); }
  .slots { display: inline-flex; flex-wrap: wrap; gap: 3px; }
  .slot { display: inline-grid; place-items: center; width: 1.15em; height: 1.3em; border-bottom: 3px solid currentColor; font-weight: 700; line-height: 1; }
  .slot.revealed { color: var(--accent-2); }
  .count { font-size: .7em; }
  .loose { font-weight: 700; letter-spacing: .05em; }
  .guess-body { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 32%); gap: calc(var(--min-box) / 3); padding: calc(var(--min-box) / 4) 0; }
  .stage { min-height: 0; display: grid; place-items: center; border-radius: 12px; background: color-mix(in srgb, var(--primary) 6%, var(--background)); overflow: hidden; }
  .stage .picture { margin: 0; max-height: 100%; height: 100%; box-shadow: none; border-radius: 0; }
  .waiting { font-size: calc(var(--min-box) * .6); opacity: .7; text-align: center; padding: 16px; }
  .side { display: flex; flex-direction: column; gap: 6px; min-height: 0; }
  .got-it { margin: 0; font-weight: 700; color: #2b9348; }
  @media (max-width: 720px) {
    .guess-body { grid-template-columns: 1fr; grid-template-rows: minmax(180px, 45%) minmax(0, 1fr); }
  }

  .scores { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; max-height: 40%; overflow-y: auto; flex: none; }
  .page .scores { max-height: none; margin-top: calc(var(--min-box) / 3); }
  .scores li { display: flex; align-items: center; gap: .6ch; padding: 2px 6px 2px 2px; border-radius: 999px; }
  .scores li.guessed { background: color-mix(in srgb, #2b9348 18%, transparent); }
  .scores li.me .name { text-decoration: underline; text-underline-offset: 3px; }
  .name { font-weight: 600; flex: 0 1 auto; min-width: 2ch; max-width: 14ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { flex: none; white-space: nowrap; font-size: .8em; padding: 0 .5ch; border-radius: 4px; background: color-mix(in srgb, var(--accent) 35%, transparent); }
  .gain { flex: none; color: #2b9348; font-weight: 700; font-size: .9em; }
  .score { flex: none; font-variant-numeric: tabular-nums; }
  @keyframes slide { from { transform: translateX(24px); opacity: 0; } }
  @keyframes pop { from { transform: scale(.6); opacity: 0; } }
</style>
