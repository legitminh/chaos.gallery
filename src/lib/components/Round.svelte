<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { LineTextBox } from '@legitminh/keyflow';
  import type { VisualEditor } from 'visual.editor';
  import Control from '../sketch/Control.svelte';
  import SketchCanvas from '../sketch/SketchCanvas.svelte';
  import Timer from './Timer.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import { seeded, streamFor } from '../game/rules';
  import { newSketch, sketchDataUrl, hasInk, decodeTo, cutGap, peerLayer, clampSide, type SketchOptions } from '../game/images';
  import { applyTiles, encodeTiles } from '../game/live';
  import type { Entry, EntryKind } from '../game/types';

  /** One round for this player: write or sketch, then submit (auto-submitted when time runs out). */
  let { round, total, kind, start, deadline }: { round: number; total: number; kind: EntryKind; start: number; deadline: number } = $props();

  const shared = $derived(session.shared!);
  const settings = untrack(() => session.shared!.settings);
  const seat = $derived(session.seat());
  const seated = $derived(seat >= 0);
  const seats = $derived(shared.seats?.length ?? 1);
  const stream = $derived(seated ? streamFor(seat, round, seats, settings, total) : -1);
  const list = $derived(stream >= 0 ? session.streams[stream] ?? [] : []);
  const previous = $derived(round > 0 ? list[round - 1] ?? undefined : undefined);
  /** The stream's latest drawing before this round. */
  const lastSketch = $derived(list.slice(0, round).findLast((entry): entry is Entry => !!entry?.image && entry.kind === 'sketch'));
  const untimed = $derived(!deadline);
  const localDeadline = $derived(session.local(deadline));
  const submitted = $derived(shared.submitted[session.selfId] === round);
  const waitingFor = $derived(shared.order.filter((id) => shared.players.some((player) => player.id === id) && shared.submitted[id] !== round).length);
  const teammates = $derived(seated ? session.team().filter((id) => id !== session.selfId) : []);
  const teamNames = $derived(teammates.map((id) => session.player(id)?.name ?? 'teammate').join(' & '));
  const question = $derived(round === 0 && stream >= 0 ? shared.questions?.[stream] : undefined);
  const homecoming = $derived(settings.bookend && round === total - 1 && total > 1);
  /** Sketch rounds that build on the last drawing show it on the canvas, not as a reference. */
  const building = settings.addOn !== 'off' || settings.animation;

  // ------------------------------------------------------------------ peek (from memory)
  let now = $state(Date.now());
  onMount(() => { const tick = setInterval(() => now = Date.now(), 250); return () => clearInterval(tick); });
  const peekLeft = $derived(settings.peekSeconds > 0 ? Math.max(0, Math.ceil((session.local(start) + settings.peekSeconds * 1000 - now) / 1000)) : Infinity);
  const hidden = $derived(peekLeft === 0);

  /** Already sent this round: the page was reloaded since. It stays sent, and "edit" starts from it. */
  const sent = untrack(() => submitted ? list[round] ?? undefined : undefined);
  let text = $state(sent?.text ?? ''), editing = $state(!sent), leaving = $state(false);
  let editor = $state.raw<VisualEditor>(), loadError = $state('');
  let canvas = $state<SketchCanvas>();

  // ------------------------------------------------------------------ the canvas
  let made = false;
  $effect(() => {
    if (kind !== 'sketch' || !seated || made) return;
    // Wait for the stream to arrive before building on its last drawing.
    if (round > 0 && building && !list.length) return;
    made = true;
    untrack(() => void makeEditor());
  });
  async function makeEditor() {
    const width = clampSide(settings.canvasWidth, 4096), height = clampSide(settings.canvasHeight, 3072);
    const options: SketchOptions = { blind: settings.blind, peers: teammates };
    try {
      if (sent?.image) options.base = await decodeTo(sent.image, width, height);
      else if (lastSketch?.image && settings.addOn !== 'off') {
        options.base = await decodeTo(lastSketch.image, width, height);
        if (settings.addOn === 'gap') cutGap(options.base, seeded(`${shared.code}:${stream}:${round}`));
      }
      if (lastSketch?.image && settings.animation) options.onion = await decodeTo(lastSketch.image, width, height);
    } catch (cause) { console.error(cause); loadError = 'the last drawing could not be loaded.'; }
    editor = newSketch(width, height, options);
  }

  // ------------------------------------------------------------------ tag team: share strokes
  $effect(() => {
    const current = editor;
    if (!current || !teammates.length) return;
    const ink = current.layers.at(-1)!;
    let sentVersion = -1, sentSurface = ink.raster, lastFull = 0;
    const timer = setInterval(() => {
      const surface = current.layers.at(-1)?.raster;
      if (!surface) return;
      // Every few seconds send everything, in case a teammate missed some (a host change, a late canvas).
      const full = surface !== sentSurface || Date.now() - lastFull > 8000;
      if (!full && surface.version === sentVersion) return;
      const data = encodeTiles(surface, full ? -1 : sentVersion);
      sentSurface = surface; sentVersion = surface.version;
      if (full) lastFull = Date.now();
      if (data) session.sendTiles(round, data);
    }, 250);
    session.ontiles = (from, at, data) => {
      const layer = peerLayer(current, from);
      if (at !== round || !layer?.raster) return;
      try { applyTiles(layer.raster, data); canvas?.refresh(); } catch (cause) { console.warn('bad tiles', cause); }
    };
    return () => { clearInterval(timer); session.ontiles = undefined; };
  });

  function submit() {
    if (!seated) return;
    if (kind === 'text') session.submit(round, { text: text.trim().slice(0, 200) });
    else if (editor) { canvas?.finishTransform(); session.submit(round, { image: sent?.image || hasInk(editor) ? sketchDataUrl(editor) : undefined }); }
    editing = false;
  }
  /** Time's up: send whatever is there, unless it was already sent unchanged. */
  function expire() { if (editing) submit(); }

  const sketchPrompt = $derived.by(() => {
    if (settings.test) return 'free draw. take your time.';
    if (settings.animation && lastSketch) return 'draw the next frame';
    if (settings.addOn === 'gap' && lastSketch) return 'fill in the missing part';
    if (settings.addOn === 'continue' && lastSketch) return 'add to this drawing';
    if (round === 0) return total === 1 ? 'make a masterpiece. anything goes.' : settings.animation ? 'draw the first frame' : 'draw anything!';
    return '';
  });
</script>

{#snippet leave()}<Control keys="esc" onclick={() => leaving = true}>leave</Control>{/snippet}
{#snippet timer()}
  {#if !untimed}<Timer deadline={localDeadline} onexpire={expire} />
  {:else if session.isHost && settings.test}<Control onclick={() => session.backToLobby()}>exit test</Control>
  {:else if session.isHost}<Control onclick={() => session.endRound()}>end round</Control>
  {:else if settings.test}<span class="muted untimed">the host exits the test</span>
  {:else}<span class="muted untimed">no timer</span>{/if}
{/snippet}
{#snippet status()}
  <span class="muted round-label">{settings.test ? 'test' : `round ${round + 1}/${total}`}</span>
  {#if teammates.length}<span class="muted">with {teamNames}</span>{/if}
  {#if !editing}<span class="muted" role="status">sent · waiting for {waitingFor}</span>
  {:else if submitted && teammates.length}<span class="muted" role="status">a teammate sent it · you can keep going</span>{/if}
  {#if settings.blind && kind === 'sketch'}<span class="muted">blindfolded</span>{/if}
{/snippet}
{#snippet peekNote()}
  {#if settings.peekSeconds > 0 && !hidden}<span class="peek" role="status">memorize it · {peekLeft}</span>{/if}
{/snippet}

{#if !seated}
  <div class="page"><div class="toolbar">{@render leave()}{@render timer()}</div><p>this game started before you joined. you'll be in the next one.</p></div>
{:else if kind === 'sketch'}
  <div class="sketch-round">
    <div class="prompt" aria-live="polite">
      {#if sketchPrompt}<strong class="prompt-text">{sketchPrompt}</strong>
      {:else if previous?.kind === 'sketch' && previous.image}
        <span class="muted">{hidden ? 'redraw it from memory' : 'redraw this'}</span>
        {#if !hidden}<img class="reference" src={previous.image} alt="the drawing to redraw" />{/if}
        {@render peekNote()}
      {:else}
        <span class="muted">draw</span>
        {#if hidden}<strong class="prompt-text muted">(from memory)</strong>
        {:else if previous?.text}<strong class="prompt-text">{previous.text}</strong>
        {:else}<strong class="prompt-text muted">nothing was written. draw anything!</strong>{/if}
        {@render peekNote()}
      {/if}
      {#if loadError}<span class="notice">{loadError}</span>{/if}
    </div>
    {#if editor}
      <SketchCanvas bind:this={canvas} {editor} locked={!editing} slots={settings.brushSlots}>
        {#snippet leading()}{@render leave()}{/snippet}
        <!-- The timer stays in view while transforming. -->
        {#snippet steady()}{@render timer()}{/snippet}
        {#snippet trailing()}
          {#if !settings.test}
            {#if editing}<Control onclick={submit}>done</Control>{:else}<Control onclick={() => editing = true}>edit</Control>{/if}
          {/if}
          {@render status()}
        {/snippet}
      </SketchCanvas>
    {:else}<p class="muted loading" aria-live="polite">getting the canvas ready…</p>{/if}
  </div>
{:else}
  <div class="page text-round">
    <div class="toolbar">{@render leave()}{@render timer()}{@render status()}</div>
    {#if round === 0 && question}
      <h1>{question}</h1>
      <p class="muted">your answer is the first prompt of your stream.</p>
    {:else if round === 0}
      <h1>{settings.pattern === 'texts' ? 'start a story' : 'write a prompt'}</h1>
      <p class="muted">{settings.pattern === 'texts' ? 'one line. the next player continues it.' : 'something for the next player to draw. weird is good.'}</p>
    {:else if previous?.kind === 'text'}
      <h1>{homecoming ? 'end your story' : 'continue the story'}</h1>
      {#if hidden}<p class="card muted">(from memory)</p>
      {:else if previous.text}<p class="card line">“{previous.text}”</p>
      {:else}<p class="card muted">nothing was written here. make something up!</p>{/if}
      {@render peekNote()}
    {:else}
      <h1>{homecoming ? 'your stream came home. what is this?' : 'what is this?'}</h1>
      {#if hidden}<p class="card muted">(from memory)</p>
      {:else if previous?.image}<img class="sketch" src={previous.image} alt="the sketch to describe" />
      {:else}<p class="card muted">nothing was drawn here. make something up!</p>{/if}
      {@render peekNote()}
    {/if}
    <div class="row entry">
      {#if editing}
        <LineTextBox bind:value={text} label={round === 0 ? 'prompt' : 'description'} placeholder={question ? 'your answer' : round === 0 ? 'a cat running a bank' : previous?.kind === 'text' ? 'and then…' : 'describe it'} maxlength={200}
          onexit={() => { if (text.trim()) submit(); }} />
        <Control onclick={submit} disabled={!text.trim()}>submit</Control>
      {:else}
        <p class="sent">“{text.trim() || '…'}”</p>
        <Control onclick={() => editing = true}>edit</Control>
      {/if}
    </div>
  </div>
{/if}

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .sketch-round { display: flex; flex-direction: column; height: 100dvh; }
  .prompt { padding: 4px max(16px, calc(var(--min-box) / 3)); font-size: calc(var(--min-box) * .7); display: flex; gap: .6ch; align-items: center; flex-wrap: wrap; }
  .prompt-text { overflow-wrap: anywhere; }
  .reference { height: calc(var(--min-box) * 3); aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 8px; box-shadow: 0 4px 16px rgb(0 0 0 / .15); }
  .peek { font-size: .7em; font-weight: 700; color: var(--accent-2); }
  .round-label, .untimed { padding-inline: .5ch; }
  .loading { padding: var(--min-box); }
  .text-round h1 { margin-top: calc(var(--min-box) / 2); }
  .line { font-weight: 600; font-size: calc(var(--min-box) * .6); overflow-wrap: anywhere; }
  .sketch { display: block; width: 100%; max-width: 720px; aspect-ratio: 4 / 3; object-fit: contain; border-radius: 12px; background: #fff;
    box-shadow: 0 8px 30px rgb(0 0 0 / .15); margin: calc(var(--min-box) / 4) 0; }
  .entry :global(.keyflow-textbox), .entry :global(textarea) { min-width: min(70vw, 28ch); }
  .sent { font-weight: 600; overflow-wrap: anywhere; }
</style>
