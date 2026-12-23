<script lang="ts">
  import { tick } from 'svelte';
  import { ExitButton, TextBox, SubKeyframe } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Overlay from './Overlay.svelte';
  import { session } from '../game/session.svelte';
  import { LIST_SOURCES, MAX_CUSTOM, answersFor, customList, downloadList, parseList } from '../game/lists';
  import type { Settings } from '../game/types';

  /**
   * The turn modes' list: where answers come from, the host's custom list (one entry per line), and,
   * for everyone, saving the list as a text file.
   */
  let { settings, host }: { settings: Settings; host: boolean } = $props();
  const songs = $derived(settings.type === 'songs');
  const noun = $derived(songs ? 'songs' : 'words');
  const custom = $derived(customList(settings));
  const answers = $derived(answersFor(settings));
  const source = $derived(settings.listSource ?? 'bank');
  const sourceLabel = $derived(LIST_SOURCES.find((item) => item.id === source)?.label ?? source);
  let editing = $state(false), draft = $state(''), message = $state(''), box = $state<ReturnType<typeof TextBox>>(), file = $state<HTMLInputElement>();
  const parsed = $derived(parseList(settings.type, draft));

  function edit() { draft = custom.join('\n'); message = ''; editing = true; void tick().then(() => box?.enter()); }
  function save() {
    const list = parseList(settings.type, draft);
    session.updateSettings(songs ? { customSongs: list } : { customWords: list });
    // A new list is meant to be played.
    if (list.length && source === 'bank') session.updateSettings({ listSource: 'both' });
    editing = false;
  }
  async function load(event: Event) {
    const input = event.currentTarget as HTMLInputElement, picked = input.files?.[0];
    input.value = '';
    if (!picked) return;
    if (picked.size > 512 * 1024) { message = 'that file is too big (512 KB at most).'; return; }
    const text = await picked.text();
    draft = draft.trim() ? `${draft.trimEnd()}\n${text}` : text;
    message = `added lines from ${picked.name}.`;
  }
  function exportList(which: 'all' | 'custom') {
    const list = which === 'custom' ? custom : answers;
    downloadList(list, `chaos-gallery-${noun}${which === 'custom' ? '-custom' : ''}`);
  }
</script>

<div class="row">
  <span class="stream-label">{noun} from</span>
  {#if host}
    <SubKeyframe label={`${noun} from: ${sourceLabel}`} items={LIST_SOURCES.map((item) => ({ id: item.id, label: item.id === source ? `${item.label} ✓` : item.label, on_select: () => session.updateSettings({ listSource: item.id }) }))} />
    <Control onclick={edit}>edit custom list ({custom.length})</Control>
  {:else}<strong>{sourceLabel}</strong> <span class="muted">custom list: {custom.length}</span>{/if}
  <Control onclick={() => exportList('all')}>export list ({answers.length})</Control>
  {#if custom.length}<Control onclick={() => exportList('custom')}>export custom ({custom.length})</Control>{/if}
  {#if source === 'custom' && !custom.length}<span class="muted">the custom list is empty, so the built-in one plays.</span>{/if}
</div>

<Overlay bind:open={editing} label={`custom ${noun}`} wide>
  <h2>custom {noun}</h2>
  <p class="muted">one per line. {songs ? 'special characters are dropped: letters (any language), digits and spaces stay, and case doesn’t matter.' : 'case and accents don’t matter when guessing.'} up to {MAX_CUSTOM}.</p>
  <div class="draft"><TextBox bind:this={box} bind:value={draft} label={`custom ${noun}, one per line`} placeholder={songs ? 'Fur Elise\nHappy Birthday' : 'banana\nhot dog'} rows={6} exitOnShiftEnter={false} exitOnClickOutside /></div>
  <p class="muted" role="status">{parsed.length} {parsed.length === 1 ? 'entry' : 'entries'}{message ? ` · ${message}` : ''}</p>
  <input bind:this={file} type="file" accept=".txt,text/plain,.csv" hidden onchange={load} />
  <div class="row">
    <Control onclick={save}>save</Control>
    <Control onclick={() => file?.click()}>add from file</Control>
    <Control onclick={() => downloadList(parsed, `chaos-gallery-${noun}-custom`)}>export</Control>
    <Control onclick={() => { draft = ''; }}>clear</Control>
    <ExitButton label="cancel" on_close={() => editing = false} />
  </div>
</Overlay>

<style>
  .draft :global(textarea), .draft :global(.keyflow-textbox) { width: 100%; box-sizing: border-box; min-height: calc(var(--min-box) * 4); max-height: 45dvh; }
</style>
