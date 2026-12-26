<script lang="ts">
  import { tick, onMount } from 'svelte';
  import { LineTextBox, localized } from '@legitminh/keyflow';
  import { session } from '../game/session.svelte';
  import { noticeText } from '../game/notices';

  /** Guess-the-word chat: the lines this player can see, and a box to guess or talk. Enter sends and keeps typing; Esc leaves the box. */
  let { placeholder, autofocus = false }: { placeholder?: string; autofocus?: boolean } = $props();
  const t = $derived(localized({
    en: { guess: 'type your guess', guessLabel: 'guess', chat: 'chat' },
    vi: { guess: 'nhập câu đoán', guessLabel: 'đoán', chat: 'trò chuyện' },
    zh: { guess: '输入你的猜测', guessLabel: '猜', chat: '聊天' },
    'zh-Hant': { guess: '輸入你的猜測', guessLabel: '猜', chat: '聊天' }
  }));
  let text = $state(''), box = $state<ReturnType<typeof LineTextBox>>(), list = $state<HTMLOListElement>();
  let sending = false;

  function keydown(event: KeyboardEvent) { if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) sending = true; }
  function exit(value: string) {
    if (!sending) return;
    sending = false;
    session.guess(value);
    text = '';
    void tick().then(() => box?.enter());
  }
  onMount(() => { if (autofocus) void tick().then(() => box?.enter()); });

  $effect(() => {
    void session.chat.length;
    void tick().then(() => { if (list) list.scrollTop = list.scrollHeight; });
  });
</script>

<div class="word-chat">
  <ol class="lines" bind:this={list} aria-live="polite" aria-label={t.chat}>
    {#each session.chat as line (line.id)}
      <li class={`line ${line.kind}`} class:inner={line.inner}>
        {#if line.kind === 'chat'}<strong>{line.name}</strong> <span>{line.text}</span>
        {:else}<span>{line.notice ? noticeText(line.notice) : line.text}</span>{/if}
      </li>
    {/each}
  </ol>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="entry" onkeydowncapture={keydown}>
    <LineTextBox bind:this={box} bind:value={text} label={t.guessLabel} placeholder={placeholder ?? t.guess} maxlength={100} onexit={exit} />
  </div>
</div>

<style>
  .word-chat { display: flex; flex-direction: column; min-height: 0; height: 100%; gap: 4px; }
  .lines { list-style: none; margin: 0; padding: 4px 6px; flex: 1 1 auto; min-height: calc(var(--min-box) * 3); overflow-y: auto; display: flex; flex-direction: column; gap: 2px;
    border: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); border-radius: 10px; }
  .line { overflow-wrap: anywhere; line-height: 1.35; animation: arrive .25s ease-out; }
  .line.correct { color: #2b9348; font-weight: 700; }
  .line.close { color: var(--accent-2); font-weight: 600; }
  .line.system { opacity: .65; font-style: italic; }
  .line.inner { color: #2b9348; }
  .entry :global(.keyflow-textbox), .entry :global(textarea) { width: 100%; min-width: 0; }
  @keyframes arrive { from { transform: translateY(6px); opacity: 0; } }
</style>
