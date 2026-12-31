<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import type { VisualEditor } from 'visual.editor';
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { noticeText } from '../game/notices';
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
  const t = $derived(localized({
    en: { someone: 'someone', playing: 'playing', drawing: 'drawing', chat: 'chat', guessed: '{n}/{total} guessed', turn: 'turn {n}/{total}', characters: '{n} characters: {list}', blank: 'blank', guessSong: 'guess the song', guessWord: 'guess the word',
      scores: 'scores', leave: 'leave', draw: 'draw', pickSong: 'pick a song to play', pickWord: 'pick a word to draw', timeRuns: 'time runs out and one is picked for you.', gettingWords: 'getting words…', you: ' (you)',
      played: '{name} played', drew: '{name} drew', skipped: 'nothing (the turn was skipped)', stop: 'stop', replay: 'replay', drawingOf: 'drawing of {word}', pickingSong: '{name} is picking a song…', isPlaying: '{name} is playing…',
      pickingWord: '{name} is picking a word…', inProgress: '{name}’s drawing in progress', isDrawing: '{name} is drawing…', gotIt: 'you got it! +{n}', knowers: 'chat with those who know', typeGuess: 'type your guess' },
    vi: { someone: 'ai đó', playing: 'đang chơi', drawing: 'đang vẽ', chat: 'trò chuyện', guessed: '{n}/{total} đã đoán ra', turn: 'lượt {n}/{total}', characters: '{n} ký tự: {list}', blank: 'trống', guessSong: 'đoán bài hát', guessWord: 'đoán từ',
      scores: 'điểm', leave: 'rời đi', draw: 'vẽ', pickSong: 'chọn một bài để chơi', pickWord: 'chọn một từ để vẽ', timeRuns: 'hết giờ thì một từ sẽ được chọn cho bạn.', gettingWords: 'đang lấy từ…', you: ' (bạn)',
      played: '{name} đã chơi', drew: '{name} đã vẽ', skipped: 'không có gì (lượt này bị bỏ qua)', stop: 'dừng', replay: 'phát lại', drawingOf: 'bức vẽ “{word}”', pickingSong: '{name} đang chọn bài hát…', isPlaying: '{name} đang chơi đàn…',
      pickingWord: '{name} đang chọn từ…', inProgress: 'bức vẽ đang vẽ dở của {name}', isDrawing: '{name} đang vẽ…', gotIt: 'bạn đoán đúng rồi! +{n}', knowers: 'trò chuyện với những người đã biết', typeGuess: 'nhập câu đoán' },
    zh: { someone: '某人', playing: '弹奏中', drawing: '画画中', chat: '聊天', guessed: '{n}/{total} 已猜中', turn: '第 {n}/{total} 回合', characters: '{n} 个字：{list}', blank: '空', guessSong: '猜歌曲', guessWord: '猜词语',
      scores: '得分', leave: '离开', draw: '画', pickSong: '选一首歌来弹', pickWord: '选一个词来画', timeRuns: '时间到了会自动替你选一个。', gettingWords: '正在获取词语…', you: '（你）',
      played: '{name} 弹的是', drew: '{name} 画的是', skipped: '无（这一回合被跳过了）', stop: '停止', replay: '重播', drawingOf: '“{word}”的画', pickingSong: '{name} 正在选歌…', isPlaying: '{name} 正在弹奏…',
      pickingWord: '{name} 正在选词…', inProgress: '{name} 正在画的画', isDrawing: '{name} 正在画…', gotIt: '你猜中了！+{n}', knowers: '和已经猜中的人聊天', typeGuess: '输入你的猜测' },
    'zh-Hant': { someone: '某人', playing: '彈奏中', drawing: '畫畫中', chat: '聊天', guessed: '{n}/{total} 已猜中', turn: '第 {n}/{total} 回合', characters: '{n} 個字：{list}', blank: '空', guessSong: '猜歌曲', guessWord: '猜詞語',
      scores: '得分', leave: '離開', draw: '畫', pickSong: '選一首歌來彈', pickWord: '選一個詞來畫', timeRuns: '時間到了會自動替你選一個。', gettingWords: '正在取得詞語…', you: '（你）',
      played: '{name} 彈的是', drew: '{name} 畫的是', skipped: '無（這一回合被跳過了）', stop: '停止', replay: '重播', drawingOf: '「{word}」的畫', pickingSong: '{name} 正在選歌…', isPlaying: '{name} 正在彈奏…',
      pickingWord: '{name} 正在選詞…', inProgress: '{name} 正在畫的畫', isDrawing: '{name} 正在畫…', gotIt: '你猜中了！+{n}', knowers: '和已經猜中的人聊天', typeGuess: '輸入你的猜測' }
  }));
  const artistName = $derived(session.player(phase.artist)?.name ?? t.someone);
  const localDeadline = $derived(session.local(phase.deadline));
  const drawing = $derived(artist && phase.name === 'draw');
  /** Guess the song: the artist plays the word (a song title) instead of drawing it. */
  const songs = untrack(() => session.shared?.settings.type === 'songs');
  const verb = $derived(songs ? t.playing : t.drawing);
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

{#snippet leave()}<Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>{/snippet}
{#snippet timer()}<Timer deadline={localDeadline} />{/snippet}
{#snippet tickerBar()}
  <div class="ticker" aria-label={t.chat} aria-live="polite">
    <div class="ticker-items">
      {#each ticker as line (line.id)}
        <span class={`tick ${line.kind}`} class:inner={line.inner}>{#if line.kind === 'chat'}<strong class="who">{line.name}</strong>{/if}{line.notice ? noticeText(line.notice) : line.text}</span>
      {/each}
    </div>
  </div>
{/snippet}
{#snippet guessedStatus()}<span class="muted status" role="status">{say(t.guessed, { n: guessedCount, total: guessers.length })}</span>{/snippet}
{#snippet turnLabel()}<span class="muted turn-label">{say(t.turn, { n: turn + 1, total: phase.total })}</span>{/snippet}

{#snippet hint()}
  {#if phase.name === 'draw'}
    {@const shown = new Map(phase.hint.shown)}
    {#if phase.hint.length !== undefined}
      <span class="slots" role="img" aria-label={say(t.characters, { n: phase.hint.length, list: Array.from({ length: phase.hint.length }, (_, i) => shown.get(i) ?? t.blank).join(', ') })}>
        {#each Array.from({ length: phase.hint.length }) as _, index (index)}
          {@const char = shown.get(index)}
          <span class="slot" class:revealed={char !== undefined}>{char === undefined ? '' : char === ' ' ? '_' : char}</span>
        {/each}
      </span>
      <span class="muted count">{phase.hint.length}</span>
    {:else if phase.hint.shown.length}
      <span class="loose">… {phase.hint.shown.map(([, char]) => char === ' ' ? '_' : char).join(' … ')} …</span>
    {:else}<span class="muted">{songs ? t.guessSong : t.guessWord}</span>{/if}
  {/if}
{/snippet}

{#snippet scoreboard()}
  <ol class="scores" aria-label={t.scores}>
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
      <span class="word-line"><span class="muted">{t.draw}</span> <strong class="word">{word}</strong></span>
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
    <h1>{songs ? t.pickSong : t.pickWord}</h1>
    {#if choices.length}
      <div class="row choices">
        {#each choices as choice, index (choice)}
          {@const by = songs ? composerOf(shared.settings.playlist, choice) : undefined}
          <Control onclick={() => session.chooseWord(turn, index)}>{choice}{#if by}<span class="muted by"> · {by}</span>{/if}</Control>
        {/each}
      </div>
      <p class="muted">{t.timeRuns}</p>
    {:else}<p class="muted" aria-live="polite">{t.gettingWords}</p>{/if}
  </div>
{:else if phase.name === 'turnEnd'}
  <div class="page">
    <div class="toolbar">{@render leave()}{@render timer()}{@render turnLabel()}</div>
    <p class="kicker">{say(songs ? t.played : t.drew, { name: artistName + (artist ? t.you : '') })}</p>
    <h1 class="reveal-word">{phase.word || t.skipped}</h1>
    {#if composer}<p class="muted composer-line">{composer}</p>{/if}
    {#if songs && finished?.notes?.length}
      {@const key = `turn:${turn}`}
      <div class="row"><Control onclick={() => replay.key === key ? stopReplay() : playRecording(key, finished.notes ?? [])}>{replay.key === key ? t.stop : t.replay}</Control></div>
    {:else if !songs && (finished?.image ?? frame)}<img class="picture" src={finished?.image ?? frame} alt={say(t.drawingOf, { word: phase.word })} />{/if}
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
          <SongListen status={say(phase.name === 'choose' ? t.pickingSong : t.isPlaying, { name: artistName })} />
        {:else if phase.name === 'choose'}
          <p class="waiting" aria-live="polite">{say(t.pickingWord, { name: artistName })}</p>
        {:else if frame}
          <img class="picture live" src={frame} alt={say(t.inProgress, { name: artistName })} />
        {:else}<p class="waiting" aria-live="polite">{say(t.isDrawing, { name: artistName })}</p>{/if}
      </div>
      <div class="side">
        {#if myPoints !== undefined}<p class="got-it" role="status">{say(t.gotIt, { n: myPoints })}</p>{/if}
        {@render scoreboard()}
        <WordChat placeholder={myPoints !== undefined ? t.knowers : t.typeGuess} autofocus={phase.name === 'draw'} />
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
