<script lang="ts">
  import { tick } from 'svelte';
  import { LineTextBox, localized } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { session } from '../game/session.svelte';
  import { noticeText } from '../game/notices';

  /** Werewolf chat: @ completes player names, mentions are highlighted. Enter sends and keeps typing; Esc leaves the box. */
  let { disabled = false, placeholder }: { disabled?: boolean; placeholder?: string } = $props();
  const t = $derived(localized({
    en: { say: 'say something', chat: 'chat', wolves: 'only werewolves see this', dead: 'only the dead see this', mention: 'mention', tab: 'tab' },
    vi: { say: 'nói gì đó', chat: 'trò chuyện', wolves: 'chỉ ma sói thấy', dead: 'chỉ người chết thấy', mention: 'nhắc tên', tab: 'tab' },
    zh: { say: '说点什么', chat: '聊天', wolves: '只有狼人能看到', dead: '只有死者能看到', mention: '提及', tab: 'tab' },
    'zh-Hant': { say: '說點什麼', chat: '聊天', wolves: '只有狼人能看到', dead: '只有死者能看到', mention: '提及', tab: 'tab' }
  }));
  let text = $state(''), box = $state<ReturnType<typeof LineTextBox>>(), list = $state<HTMLOListElement>();
  let sending = false;

  const names = $derived((session.shared?.order ?? []).map((id) => ({ id, name: session.nameOf(id) })).filter((item) => item.name));
  /** Longest names first, so "ana b" wins over "ana". */
  const pattern = $derived.by(() => {
    const sorted = [...new Set(names.map((item) => item.name))].sort((a, b) => b.length - a.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return sorted.length ? new RegExp(`@(${sorted.join('|')})`, 'giu') : undefined;
  });
  const myName = $derived(session.nameOf(session.selfId).toLowerCase());

  /** Text split into plain parts and mentions. */
  function parts(value: string) {
    if (!pattern) return [{ text: value, mention: false }];
    const out: { text: string; mention: boolean; me?: boolean }[] = [];
    let last = 0;
    for (const match of value.matchAll(pattern)) {
      if (match.index > last) out.push({ text: value.slice(last, match.index), mention: false });
      out.push({ text: match[0], mention: true, me: match[1].toLowerCase() === myName });
      last = match.index + match[0].length;
    }
    if (last < value.length) out.push({ text: value.slice(last), mention: false });
    return out;
  }
  const mentionsMe = (value: string) => parts(value).some((part) => part.me);

  // @ autocomplete: the partial name after the last @ at the end of the text.
  const partial = $derived(/(?:^|\s)@([^@\n]{0,24})$/.exec(text)?.[1]);
  const suggestions = $derived(partial === undefined ? [] : names.filter((item) => item.name.toLowerCase().startsWith(partial.toLowerCase()) && item.name.toLowerCase() !== partial.toLowerCase()).slice(0, 6));
  function complete(name: string) {
    text = text.replace(/@[^@\n]{0,24}$/, `@${name} `);
    void tick().then(() => box?.enter());
  }

  /** Add a mention of `name` to the message being typed, and start typing. */
  export function mention(name: string) {
    const trimmed = text.replace(/\s+$/, '');
    text = `${trimmed}${trimmed ? ' ' : ''}@${name} `;
    void tick().then(() => box?.enter());
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === 'Tab' && suggestions.length) { event.preventDefault(); event.stopPropagation(); complete(suggestions[0].name); return; }
    if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) sending = true;
  }
  function exit(value: string) {
    if (!sending) return;
    sending = false;
    session.wolfSay(value);
    text = '';
    void tick().then(() => box?.enter());
  }

  $effect(() => {
    void session.chat.length;
    void tick().then(() => { if (list) list.scrollTop = list.scrollHeight; });
  });
</script>

<div class="wolf-chat">
  <ol class="lines" bind:this={list} aria-live="polite" aria-label={t.chat}>
    {#each session.chat as line (line.id)}
      <li class={`line ${line.kind}`} class:me={line.kind !== 'system' && mentionsMe(line.text)}>
        {#if line.kind === 'system'}<span>{line.notice ? noticeText(line.notice) : line.text}</span>
        {:else}
          {#if line.kind === 'wolf'}<span class="badge" title={t.wolves}>🐺</span>{:else if line.kind === 'ghost'}<span class="badge" title={t.dead}>👻</span>{/if}
          <strong>{line.name}</strong>
          <span>{#each parts(line.text) as part, i (i)}{#if part.mention}<mark class:me={part.me}>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
        {/if}
      </li>
    {/each}
  </ol>
  {#if suggestions.length}
    <div class="suggest" aria-label={t.mention}>
      {#each suggestions as item (item.id)}<Control onclick={() => complete(item.name)}>@{item.name}</Control>{/each}
      <span class="muted">{t.tab}</span>
    </div>
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="entry" onkeydowncapture={keydown}>
    <LineTextBox bind:this={box} bind:value={text} label={t.chat} placeholder={placeholder ?? t.say} {disabled} maxlength={300} onexit={exit} />
  </div>
</div>

<style>
  .wolf-chat { display: flex; flex-direction: column; min-height: 0; min-width: 0; height: 100%; gap: 4px; }
  .entry { min-width: 0; }
  .entry :global(.text-entry) { max-width: 100%; overflow: hidden; }
  .lines { list-style: none; margin: 0; padding: 4px 6px; flex: 1 1 auto; min-height: calc(var(--min-box) * 3); overflow-y: auto; display: flex; flex-direction: column; gap: 2px;
    border: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); border-radius: 10px; }
  .line { overflow-wrap: anywhere; line-height: 1.35; animation: arrive .25s ease-out; padding: 0 4px; border-radius: 6px; }
  .line.system { opacity: .7; font-style: italic; }
  .line.wolf { color: #c1121f; }
  .line.ghost { opacity: .6; }
  .line.me { background: color-mix(in srgb, var(--accent) 22%, transparent); }
  .badge { margin-right: .3ch; }
  mark { background: color-mix(in srgb, #3a86ff 25%, transparent); color: inherit; border-radius: 4px; padding: 0 2px; font-weight: 600; }
  mark.me { background: color-mix(in srgb, var(--accent) 60%, transparent); }
  .suggest { display: flex; flex-wrap: wrap; align-items: center; gap: 0 .6ch; }
  .entry :global(.keyflow-textbox), .entry :global(textarea) { width: 100%; min-width: 0; }
  @keyframes arrive { from { transform: translateY(6px); opacity: 0; } }
</style>
