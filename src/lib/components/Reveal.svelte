<script lang="ts">
  import Control from '../sketch/Control.svelte';
  import StreamChat from './StreamChat.svelte';
  import Flipbook from './Flipbook.svelte';
  import ExportButtons from './ExportButtons.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import type { Entry } from '../game/types';

  /** The host walks everyone through each stream, one message at a time. */
  let { stream, step }: { stream: number; step: number } = $props();
  let leaving = $state(false);
  const list = $derived(session.streams[stream] ?? []);
  const entries = $derived(list.slice(0, step + 1).filter((entry): entry is Entry => !!entry));
  const ended = $derived(step >= list.length - 1);
  const lastStream = $derived(stream >= session.streams.length - 1);
  const starter = $derived(list[0]?.authorName ?? '');
  const settings = $derived(session.shared!.settings);
  const voting = $derived(settings.voteArt || settings.votePrompt);
  const frames = $derived(settings.animation ? entries.filter((entry) => entry.kind === 'sketch' && entry.image).map((entry) => entry.image!) : []);
  const nextLabel = $derived(!ended ? 'next' : !lastStream ? 'next stream' : voting ? 'start voting' : 'finish');
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>leave</Control>
    <h1>{starter}'s stream <span class="muted">· {stream + 1}/{session.streams.length}</span></h1>
  </div>
  {#key stream}<div class="chat-wrap">
    {#if frames.length > 1}<Flipbook {frames} frameMs={settings.frameMs} />{/if}
    <StreamChat {entries} />
  </div>{/key}
  <div class="row controls">
    {#if session.isHost}<Control onclick={() => session.advance()}>{nextLabel}</Control>
    {:else}<span class="muted" aria-live="polite">the host reveals what's next.</span>{/if}
    {#if ended}<span class="muted">stream complete</span><ExportButtons entries={list.filter((entry): entry is Entry => !!entry)} />{/if}
  </div>
</div>

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .chat-wrap { padding: calc(var(--min-box) / 2) 0; }
  .controls { position: sticky; bottom: 0; background: var(--background); padding: 6px 0; 
    border-top: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); }
</style>
