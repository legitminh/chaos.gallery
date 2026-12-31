<script lang="ts">
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { someoneWhoLeft } from '../game/notices';
  import Avatar from './Avatar.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { onDestroy } from 'svelte';
  import { session } from '../game/session.svelte';
  import { composerOf } from '../game/songs';
  import { playRecording, replay, stopReplay } from '../music/audio.svelte';
  import type { Drawing } from '../game/types';

  /** Guess the word, game over: the leaderboard, then every drawing with its word. */
  const shared = $derived(session.shared!);
  const ranked = $derived(Object.entries(shared.scores ?? {})
    .map(([id, score]) => ({ id, score, name: session.player(id)?.name ?? (session.gallery.find((item) => item.author === id)?.authorName || someoneWhoLeft()) }))
    .sort((a, b) => b.score - a.score));
  const top = $derived(ranked[0]?.score ?? 0);
  let leaving = $state(false);
  const songs = $derived(shared.settings.type === 'songs');
  onDestroy(stopReplay);

  function download(drawing: Drawing) {
    if (!drawing.image) return;
    const link = document.createElement('a');
    const extension = drawing.image.startsWith('data:image/webp') ? 'webp' : 'png';
    link.href = drawing.image; link.download = `chaos-gallery-${drawing.turn + 1}-${drawing.word.replace(/\s+/g, '-')}.${extension}`;
    document.body.append(link); link.click(); link.remove();
  }
  const t = $derived(localized({
    en: { leave: 'leave lobby', final: 'final scores', you: ' (you)', songs: 'songs', playedBy: 'played by {name}', stop: 'stop', replay: 'replay', silent: '(silent)', noSongs: 'no songs this time.', drawings: 'drawings',
      drawingOf: '{name}’s drawing of {word}', blank: '(blank)', by: 'by {name}', download: 'download', noDrawings: 'no drawings this time.', again: 'play again', change: 'change settings', waiting: 'waiting for the host to start again…' },
    vi: { leave: 'rời phòng', final: 'điểm chung cuộc', you: ' (bạn)', songs: 'bài hát', playedBy: '{name} chơi', stop: 'dừng', replay: 'phát lại', silent: '(im lặng)', noSongs: 'lần này không có bài hát nào.', drawings: 'các bức vẽ',
      drawingOf: 'bức vẽ “{word}” của {name}', blank: '(trống)', by: 'của {name}', download: 'tải xuống', noDrawings: 'lần này không có bức vẽ nào.', again: 'chơi lại', change: 'đổi cài đặt', waiting: 'đang chờ chủ phòng bắt đầu lại…' },
    zh: { leave: '离开房间', final: '最终得分', you: '（你）', songs: '歌曲', playedBy: '由 {name} 弹奏', stop: '停止', replay: '重播', silent: '（无声）', noSongs: '这次没有歌曲。', drawings: '画作',
      drawingOf: '{name} 画的“{word}”', blank: '（空白）', by: '作者 {name}', download: '下载', noDrawings: '这次没有画作。', again: '再玩一次', change: '更改设置', waiting: '等待房主重新开始…' },
    'zh-Hant': { leave: '離開房間', final: '最終得分', you: '（你）', songs: '歌曲', playedBy: '由 {name} 彈奏', stop: '停止', replay: '重播', silent: '（無聲）', noSongs: '這次沒有歌曲。', drawings: '畫作',
      drawingOf: '{name} 畫的「{word}」', blank: '（空白）', by: '作者 {name}', download: '下載', noDrawings: '這次沒有畫作。', again: '再玩一次', change: '更改設定', waiting: '等待房主重新開始…' }
  }));
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>
    <h1>{t.final}</h1>
  </div>

  <ol class="board">
    {#each ranked as player, index (player.id)}
      <li class:winner={top > 0 && player.score === top} style:--delay={`${index * 120}ms`}>
        <span class="place">{index + 1}</span>
        <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} />
        <span class="name">{player.name}{player.id === session.selfId ? t.you : ''}</span>
        <span class="spacer"></span>
        <strong class="score">{player.score}</strong>
      </li>
    {/each}
  </ol>

  {#if songs}
  <h2>{t.songs}</h2>
  {#if session.gallery.length}
    <ol class="songs">
      {#each session.gallery as drawing (drawing.turn)}
        {@const key = `song:${drawing.turn}`}
        {@const composer = composerOf(shared.settings.playlist, drawing.word)}
        <li>
          <strong>{drawing.word}</strong>{#if composer}<span class="muted"> · {composer}</span>{/if}
          <span class="muted">{say(t.playedBy, { name: drawing.authorName || someoneWhoLeft() })}</span>
          {#if drawing.notes?.length}<Control onclick={() => replay.key === key ? stopReplay() : playRecording(key, drawing.notes ?? [])}>{replay.key === key ? t.stop : t.replay}</Control>
          {:else}<span class="muted">{t.silent}</span>{/if}
        </li>
      {/each}
    </ol>
  {:else}<p class="muted">{t.noSongs}</p>{/if}
  {:else}
  <h2>{t.drawings}</h2>
  {#if session.gallery.length}
    <div class="gallery">
      {#each session.gallery as drawing (drawing.turn)}
        <figure class="card">
          {#if drawing.image}<img src={drawing.image} alt={say(t.drawingOf, { name: drawing.authorName || someoneWhoLeft(), word: drawing.word })} />
          {:else}<div class="blank muted">{t.blank}</div>{/if}
          <figcaption>
            <strong>{drawing.word}</strong> <span class="muted">{say(t.by, { name: drawing.authorName || someoneWhoLeft() })}</span>
            {#if drawing.image}<Control onclick={() => download(drawing)}>{t.download}</Control>{/if}
          </figcaption>
        </figure>
      {/each}
    </div>
  {:else}<p class="muted">{t.noDrawings}</p>{/if}
  {/if}

  <div class="row end">
    {#if session.isHost}
      <Control onclick={() => session.start()}>{t.again}</Control>
      <Control onclick={() => session.backToLobby()}>{t.change}</Control>
    {:else}<span class="muted">{t.waiting}</span>{/if}
  </div>
</div>

<ConfirmLeave bind:open={leaving} message={say({ en: 'leave the lobby?', vi: 'rời phòng?', zh: '离开房间？', 'zh-Hant': '離開房間？' })} onconfirm={() => session.leave()} />

<style>
  .board { list-style: none; margin: calc(var(--min-box) / 3) 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .board li { display: flex; align-items: center; gap: .8ch; padding: 4px 12px 4px 4px; border-radius: 999px; font-size: calc(var(--min-box) * .5);
    border: 1px solid color-mix(in srgb, var(--tertiary) 50%, transparent); animation: rise .5s var(--delay) ease-out both; }
  .board li.winner { background: color-mix(in srgb, var(--accent) 35%, transparent); border-color: var(--accent); font-size: calc(var(--min-box) * .65); }
  .place { width: 2ch; text-align: center; font-weight: 800; opacity: .7; }
  .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .score { font-variant-numeric: tabular-nums; }
  .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 12px; }
  figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  figure img, .blank { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 10px; }
  .blank { display: grid; place-items: center; background: color-mix(in srgb, var(--primary) 6%, var(--background)); }
  figcaption { display: flex; flex-wrap: wrap; align-items: center; gap: .2ch .6ch; }
  .songs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .songs li { display: flex; flex-wrap: wrap; align-items: center; gap: .2ch .8ch; }
  .end { margin-top: var(--min-box); }
  @keyframes rise { from { transform: translateY(16px); opacity: 0; } }
</style>
