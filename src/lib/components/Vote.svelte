<script lang="ts">
  import { localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Timer from './Timer.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import type { VoteCategory } from '../game/types';

  let { category, deadline }: { category: VoteCategory; deadline: number } = $props();
  let leaving = $state(false);
  const t = $derived(localized({
    en: { leave: 'leave', art: 'vote: best art', prompt: 'vote: best prompt', voted: '{n}/{total} voted', pickArt: 'pick your favourite. you can’t vote for your own, and you can change your mind until time runs out.',
      pickLine: 'pick your favourite line. you can’t vote for your own, and you can change your mind until time runs out.', own: 'your own entry', forSketch: 'vote for the sketch by {name}', forLine: 'vote for “{text}” by {name}', yours: 'yours', yourVote: ' · your vote ✓' },
    vi: { leave: 'rời đi', art: 'bỏ phiếu: bức vẽ đẹp nhất', prompt: 'bỏ phiếu: đề bài hay nhất', voted: '{n}/{total} đã bỏ phiếu', pickArt: 'chọn bức bạn thích nhất. không được bầu cho chính mình, và có thể đổi ý cho đến khi hết giờ.',
      pickLine: 'chọn câu bạn thích nhất. không được bầu cho chính mình, và có thể đổi ý cho đến khi hết giờ.', own: 'bài của chính bạn', forSketch: 'bầu bức vẽ của {name}', forLine: 'bầu “{text}” của {name}', yours: 'của bạn', yourVote: ' · phiếu của bạn ✓' },
    zh: { leave: '离开', art: '投票：最佳画作', prompt: '投票：最佳题目', voted: '{n}/{total} 已投票', pickArt: '选出你最喜欢的。不能投给自己，时间结束前可以改主意。',
      pickLine: '选出你最喜欢的句子。不能投给自己，时间结束前可以改主意。', own: '你自己的作品', forSketch: '投给 {name} 的画', forLine: '投给 {name} 的“{text}”', yours: '你的', yourVote: ' · 你的投票 ✓' },
    'zh-Hant': { leave: '離開', art: '投票：最佳畫作', prompt: '投票：最佳題目', voted: '{n}/{total} 已投票', pickArt: '選出你最喜歡的。不能投給自己，時間結束前可以改主意。',
      pickLine: '選出你最喜歡的句子。不能投給自己，時間結束前可以改主意。', own: '你自己的作品', forSketch: '投給 {name} 的畫', forLine: '投給 {name} 的「{text}」', yours: '你的', yourVote: ' · 你的投票 ✓' }
  }));
  const shared = $derived(session.shared!);
  const keys = $derived(session.candidates(category));
  const mine = $derived(shared.votes[session.selfId]);
  const cast = $derived(Object.keys(shared.votes).length);
  /** Players with something they're allowed to vote for. */
  const eligible = $derived(shared.players.filter((player) => keys.some((key) => { const entry = session.entry(key); return entry?.author !== player.id && !entry?.team?.includes(player.id); })).length);
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>
    <Timer deadline={session.local(deadline)} />
    <h1>{category === 'art' ? t.art : t.prompt}</h1>
    <span class="spacer"></span><span class="muted" role="status">{say(t.voted, { n: cast, total: eligible })}</span>
  </div>
  <p class="muted">{category === 'prompt' ? t.pickLine : t.pickArt}</p>
  <div class="grid" class:text={category === 'prompt'}>
    {#each keys as key (key)}
      {@const entry = session.entry(key)!}
      {@const own = entry.author === session.selfId || !!entry.team?.includes(session.selfId)}
      <div class="candidate" class:chosen={mine === key} class:own>
        <Control onclick={() => session.vote(category, key)} disabled={own} aria-pressed={mine === key}
          aria-label={own ? t.own : say(entry.kind === 'sketch' ? t.forSketch : t.forLine, { name: entry.authorName, text: entry.text ?? '' })}>
          <span class="choice">
            {#if entry.kind === 'sketch'}<img src={entry.image} alt="" />{:else}<span class="line">“{entry.text}”</span>{/if}
            <span class="by muted">{own ? t.yours : entry.authorName}{mine === key ? t.yourVote : ''}</span>
          </span>
        </Control>
      </div>
    {/each}
  </div>
</div>

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: calc(var(--min-box) / 3); margin-top: calc(var(--min-box) / 3); }
  .candidate :global(.control), .candidate :global(button) { width: 100%; height: 100%; }
  .candidate :global(button) { border-radius: 14px; border: 2px solid transparent; padding: 6px; text-align: left; }
  .candidate.chosen :global(button) { border-color: var(--accent-2); background: color-mix(in srgb, var(--accent) 20%, transparent); }
  .choice { display: flex; flex-direction: column; gap: 4px; width: 100%; }
  img { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 10px; }
  .line { font-weight: 600; overflow-wrap: anywhere; white-space: normal; }
  .by { font-size: .8em; }
</style>
