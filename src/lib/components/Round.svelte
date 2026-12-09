<script lang="ts">
  import { untrack } from 'svelte';
  import { LineTextBox } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import SketchCanvas from '../sketch/SketchCanvas.svelte';
  import Timer from './Timer.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import { streamFor } from '../game/rules';
  import { newSketch, sketchDataUrl, hasInk } from '../game/images';
  import type { EntryKind } from '../game/types';

  /** One round for this player: write or sketch, then submit (auto-submitted when time runs out). */
  let { round, total, kind, deadline }: { round: number; total: number; kind: EntryKind; deadline: number } = $props();

  const shared = $derived(session.shared!);
  const seat = $derived(session.seat());
  const seated = $derived(seat >= 0);
  const stream = $derived(seated ? streamFor(seat, round, shared.order.length) : -1);
  const previous = $derived(round > 0 && stream >= 0 ? session.streams[stream]?.[round - 1] ?? undefined : undefined);
  const localDeadline = $derived(session.local(deadline));
  const submitted = $derived(shared.submitted[session.selfId] === round);
  const waitingFor = $derived(shared.order.filter((id) => shared.players.some((player) => player.id === id) && shared.submitted[id] !== round).length);

  let text = $state(''), editing = $state(true), leaving = $state(false);
  const editor = untrack(() => kind === 'sketch' ? newSketch(session.shared?.settings.canvasWidth, session.shared?.settings.canvasHeight) : undefined);
  let canvas = $state<SketchCanvas>();

  function submit() {
    if (!seated) return;
    if (kind === 'text') session.submit(round, { text: text.trim().slice(0, 200) });
    else if (editor) { canvas?.finishTransform(); session.submit(round, { image: hasInk(editor) ? sketchDataUrl(editor) : undefined }); }
    editing = false;
  }
  /** Time's up: send whatever is there, unless it was already sent unchanged. */
  function expire() { if (editing) submit(); }
</script>

{#snippet leave()}<Control keys="esc" onclick={() => leaving = true}>leave</Control>{/snippet}
{#snippet timer()}<Timer deadline={localDeadline} onexpire={expire} />{/snippet}
{#snippet status()}
  <span class="muted round-label">round {round + 1}/{total}</span>
  {#if !editing}<span class="muted" role="status">sent · waiting for {waitingFor}</span>{/if}
{/snippet}

{#if !seated}
  <div class="page"><div class="toolbar">{@render leave()}{@render timer()}</div><p>this game started before you joined. you'll be in the next one.</p></div>
{:else if kind === 'sketch' && editor}
  <div class="sketch-round">
    <div class="prompt" aria-live="polite">
      <span class="muted">draw</span>
      {#if previous?.text}<strong class="prompt-text">{previous.text}</strong>
      {:else}<strong class="prompt-text muted">nothing was written. draw anything!</strong>{/if}
    </div>
    <SketchCanvas bind:this={canvas} {editor} locked={!editing}>
      {#snippet leading()}{@render leave()}{@render timer()}{/snippet}
      {#snippet trailing()}
        {#if editing}<Control onclick={submit}>done</Control>{:else}<Control onclick={() => editing = true}>edit</Control>{/if}
        {@render status()}
      {/snippet}
    </SketchCanvas>
  </div>
{:else}
  <div class="page text-round">
    <div class="toolbar">{@render leave()}{@render timer()}{@render status()}</div>
    {#if round === 0}
      <h1>write a prompt</h1>
      <p class="muted">something for the next player to draw. weird is good.</p>
    {:else}
      <h1>what is this?</h1>
      {#if previous?.image}<img class="sketch" src={previous.image} alt="the sketch to describe" />
      {:else}<p class="card muted">nothing was drawn here. make something up!</p>{/if}
    {/if}
    <div class="row entry">
      {#if editing}
        <LineTextBox bind:value={text} label={round === 0 ? 'prompt' : 'description'} placeholder={round === 0 ? 'a cat running a bank' : 'describe it'} maxlength={200}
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
  .prompt { padding: 4px max(16px, calc(var(--min-box) / 3)); font-size: calc(var(--min-box) * .7); display: flex; gap: .6ch; align-items: baseline; flex-wrap: wrap; }
  .prompt-text { overflow-wrap: anywhere; }
  .round-label { padding-inline: .5ch; }
  .text-round h1 { margin-top: calc(var(--min-box) / 2); }
  .sketch { display: block; width: 100%; max-width: 720px; aspect-ratio: 4 / 3; object-fit: contain; border-radius: 12px; background: #fff;
    box-shadow: 0 8px 30px rgb(0 0 0 / .15); margin: calc(var(--min-box) / 4) 0; }
  .entry :global(.keyflow-textbox), .entry :global(textarea) { min-width: min(70vw, 28ch); }
  .sent { font-weight: 600; overflow-wrap: anywhere; }
</style>
