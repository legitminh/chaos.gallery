<script lang="ts">
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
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
  const t = $derived(localized({
    en: { next: 'next', nextStream: 'next stream', vote: 'start voting', finish: 'finish', leave: 'leave', stream: '{name}’s stream', hostReveals: 'the host reveals what’s next.', complete: 'stream complete' },
    vi: { next: 'tiếp', nextStream: 'chuỗi tiếp theo', vote: 'bắt đầu bỏ phiếu', finish: 'kết thúc', leave: 'rời đi', stream: 'chuỗi của {name}', hostReveals: 'chủ phòng sẽ công bố phần tiếp theo.', complete: 'hết chuỗi' },
    zh: { next: '下一步', nextStream: '下一条链', vote: '开始投票', finish: '结束', leave: '离开', stream: '{name} 的链', hostReveals: '由房主揭晓接下来的内容。', complete: '这条链结束了' },
    'zh-Hant': { next: '下一步', nextStream: '下一條鏈', vote: '開始投票', finish: '結束', leave: '離開', stream: '{name} 的鏈', hostReveals: '由房主揭曉接下來的內容。', complete: '這條鏈結束了' }
  }));
  const nextLabel = $derived(!ended ? t.next : !lastStream ? t.nextStream : voting ? t.vote : t.finish);
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>
    <h1>{say(t.stream, { name: starter })} <span class="muted">· {stream + 1}/{session.streams.length}</span></h1>
  </div>
  {#key stream}<div class="chat-wrap">
    {#if frames.length > 1}<Flipbook {frames} frameMs={settings.frameMs} />{/if}
    <StreamChat {entries} />
  </div>{/key}
  <div class="row controls">
    {#if session.isHost}<Control onclick={() => session.advance()}>{nextLabel}</Control>
    {:else}<span class="muted" aria-live="polite">{t.hostReveals}</span>{/if}
    {#if ended}<span class="muted">{t.complete}</span><ExportButtons entries={list.filter((entry): entry is Entry => !!entry)} />{/if}
  </div>
</div>

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .chat-wrap { padding: calc(var(--min-box) / 2) 0; }
  .controls { position: sticky; bottom: 0; background: var(--background); padding: 6px 0; 
    border-top: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); }
</style>
