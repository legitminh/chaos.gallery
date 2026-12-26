<script lang="ts">
  import { onMount, onDestroy, type Snippet } from 'svelte';
  import { localized } from '@legitminh/keyflow';
  import PianoKeyboard from './PianoKeyboard.svelte';
  import KeyboardMenu from './KeyboardMenu.svelte';
  import { keyboard, setKeyboard } from '../keyboard.svelte';
  import { audio, noteOff, noteOn, prepareAudio, stopAll, unlockAudio } from '../audio.svelte';
  import type { PianoNote } from '../notes';
  import type { NoteEvent } from '../../game/types';

  /** Guess the song, the artist's screen: the keyboard, its settings on the top bar, and every key sent to the listeners. */
  let { title, composer, onnote, leading, trailing, chat }: {
    title: string;
    composer?: string;
    onnote: (note: NoteEvent) => void;
    leading?: Snippet;
    trailing?: Snippet;
    chat?: Snippet;
  } = $props();
  let settingsOpen = $state(false);
  let keys = $state<ReturnType<typeof PianoKeyboard>>();
  const started = performance.now();
  let nextId = 0;
  const ids = new Map<string, { id: number; midi: number }>();
  const at = () => Math.round(performance.now() - started);

  function press(source: string, note: PianoNote) {
    const id = ++nextId;
    ids.set(source, { id, midi: note.midi });
    void unlockAudio();
    noteOn(`local:${id}`, note.midi);
    onnote({ id, midi: note.midi, on: true, at: at(), instrument: keyboard.instrument });
  }
  function release(source: string) {
    const held = ids.get(source);
    if (!held) return;
    ids.delete(source);
    noteOff(`local:${held.id}`);
    onnote({ id: held.id, midi: held.midi, on: false, at: at() });
  }
  function selectInstrument(id: string) {
    keys?.releaseAll();
    setKeyboard({ instrument: id });
    void prepareAudio(id);
  }
  $effect(() => { if (settingsOpen) keys?.releaseAll(); });
  onMount(() => { void prepareAudio(); });
  onDestroy(() => { keys?.releaseAll(); stopAll(); });
  const t = $derived(localized({
    en: { play: 'play', loading: 'loading sounds…', failed: 'sounds failed to load' },
    vi: { play: 'chơi', loading: 'đang tải âm thanh…', failed: 'không tải được âm thanh' },
    zh: { play: '弹奏', loading: '正在加载声音…', failed: '声音加载失败' },
    'zh-Hant': { play: '彈奏', loading: '正在載入聲音…', failed: '聲音載入失敗' }
  }));
</script>

<div class="song-play">
  <div class="toolbar song-bar">
    {@render leading?.()}
    <span class="song-line"><span class="muted">{t.play}</span> <strong class="title">{title}</strong>{#if composer}<span class="muted composer"> · {composer}</span>{/if}</span>
    <KeyboardMenu bind:open={settingsOpen} oninstrument={selectInstrument} />
    {#if audio.loading}<span class="muted" role="status">{t.loading}</span>{:else if audio.failed}<span class="notice" role="alert">{t.failed}</span>{/if}
    <span class="spacer"></span>
    {@render trailing?.()}
  </div>
  {@render chat?.()}
  <PianoKeyboard bind:this={keys} disabled={settingsOpen} onpress={press} onrelease={release} onactivate={() => void unlockAudio()} />
</div>

<style>
  .song-play { display: flex; flex-direction: column; height: 100dvh; padding: 0 max(8px, calc(var(--min-box) / 4)); }
  .song-bar { flex-wrap: wrap; }
  .song-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; padding-inline: .5ch; }
  .composer { font-size: .85em; }
</style>
