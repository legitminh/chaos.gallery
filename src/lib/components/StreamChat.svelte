<script lang="ts">
  import { tick } from 'svelte';
  import { localized, say } from '@legitminh/keyflow';
  import Avatar from './Avatar.svelte';
  import { session } from '../game/session.svelte';
  import type { Entry } from '../game/types';
  import { questionText } from '../game/questions';

  /** A stream as a chat: each step is a message from its author. New messages scroll into view. */
  let { entries, autoscroll = true }: { entries: Entry[]; autoscroll?: boolean } = $props();
  let list = $state<HTMLOListElement>();
  const t = $derived(localized({
    en: { drewNext: 'drew next', drew: 'drew', answered: 'answered', wrote: 'wrote', continued: 'continued', guessed: 'guessed', you: ' (you)', nothing: '(nothing)', sketchBy: 'sketch by {name}' },
    vi: { drewNext: 'vẽ tiếp', drew: 'đã vẽ', answered: 'đã trả lời', wrote: 'đã viết', continued: 'viết tiếp', guessed: 'đã đoán', you: ' (bạn)', nothing: '(không có gì)', sketchBy: 'hình vẽ của {name}' },
    zh: { drewNext: '接着画', drew: '画了', answered: '回答了', wrote: '写了', continued: '接着写', guessed: '猜了', you: '（你）', nothing: '（空白）', sketchBy: '{name} 的画' },
    'zh-Hant': { drewNext: '接著畫', drew: '畫了', answered: '回答了', wrote: '寫了', continued: '接著寫', guessed: '猜了', you: '（你）', nothing: '（空白）', sketchBy: '{name} 的畫' }
  }));
  /** What a step did, from what came before it. */
  function verb(entry: Entry, index: number) {
    const before = entries[index - 1];
    if (entry.kind === 'sketch') return before?.kind === 'sketch' ? t.drewNext : t.drew;
    if (!index) return entry.question ? t.answered : t.wrote;
    return before?.kind === 'text' ? t.continued : t.guessed;
  }
  $effect(() => {
    const count = entries.length;
    if (!autoscroll || !count) return;
    void tick().then(() => {
      const last = list?.lastElementChild as HTMLElement | null;
      const scroll = () => last?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      // Wait for a sketch to load so the scroll accounts for its height.
      const image = last?.querySelector('img');
      if (image && !image.complete) image.addEventListener('load', scroll, { once: true }); else scroll();
    });
  });
</script>

<ol class="chat" bind:this={list}>
  {#each entries as entry, index (index)}
    {@const mine = entry.author === session.selfId || !!entry.team?.includes(session.selfId)}
    <li class="message" class:mine>
      <Avatar id={entry.author} name={entry.authorName} src={session.avatars[entry.author]} />
      <div class="bubble" class:sketch={entry.kind === 'sketch' && !entry.skipped}>
        <span class="author">{entry.authorName}{mine ? t.you : ''} <span class="muted">{verb(entry, index)}</span></span>
        {#if entry.question}<span class="question muted">“{questionText(entry.question)}”</span>{/if}
        {#if entry.skipped}<span class="muted"><em>{t.nothing}</em></span>
        {:else if entry.kind === 'sketch' && entry.image}<img src={entry.image} alt={say(t.sketchBy, { name: entry.authorName })} />
        {:else}<span class="text">{entry.text}</span>{/if}
      </div>
    </li>
  {/each}
</ol>

<style>
  .chat { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--min-box) / 3); }
  .message { display: flex; gap: .8ch; align-items: flex-end; animation: arrive .45s cubic-bezier(.2, 1.4, .4, 1); }
  .message.mine { flex-direction: row-reverse; }
  .bubble { max-width: min(80%, 640px); padding: calc(var(--min-box) / 5) calc(var(--min-box) / 3); border-radius: 18px 18px 18px 4px;
    background: color-mix(in srgb, var(--primary) 9%, var(--background)); display: flex; flex-direction: column; gap: 4px; }
  .mine .bubble { border-radius: 18px 18px 4px 18px; background: color-mix(in srgb, var(--accent) 30%, var(--background)); }
  .bubble.sketch { padding: 6px; }
  .author { font-size: .8em; font-weight: 600; padding-inline: 4px; }
  .question { font-size: .8em; padding-inline: 4px; font-style: italic; }
  .text { font-weight: 600; overflow-wrap: anywhere; }
  img { display: block; width: 100%; max-width: 600px; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 12px; }
  @keyframes arrive { from { transform: translateY(24px) scale(.96); opacity: 0; } }
</style>
