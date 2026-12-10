<script lang="ts">
  import Control from '../sketch/Control.svelte';
  import Timer from './Timer.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import type { VoteCategory } from '../game/types';

  let { category, deadline }: { category: VoteCategory; deadline: number } = $props();
  let leaving = $state(false);
  const shared = $derived(session.shared!);
  const keys = $derived(session.candidates(category));
  const mine = $derived(shared.votes[session.selfId]);
  const cast = $derived(Object.keys(shared.votes).length);
  /** Players with something they're allowed to vote for. */
  const eligible = $derived(shared.players.filter((player) => keys.some((key) => { const entry = session.entry(key); return entry?.author !== player.id && !entry?.team?.includes(player.id); })).length);
</script>

<div class="page">
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>leave</Control>
    <Timer deadline={session.local(deadline)} />
    <h1>vote: best {category === 'art' ? 'art' : 'prompt'}</h1>
    <span class="spacer"></span><span class="muted" role="status">{cast}/{eligible} voted</span>
  </div>
  <p class="muted">pick your favourite{category === 'prompt' ? ' line' : ''}. you can't vote for your own, and you can change your mind until time runs out.</p>
  <div class="grid" class:text={category === 'prompt'}>
    {#each keys as key (key)}
      {@const entry = session.entry(key)!}
      {@const own = entry.author === session.selfId || !!entry.team?.includes(session.selfId)}
      <div class="candidate" class:chosen={mine === key} class:own>
        <Control onclick={() => session.vote(category, key)} disabled={own} aria-pressed={mine === key}
          aria-label={own ? 'your own entry' : `vote for ${entry.kind === 'sketch' ? 'sketch' : `“${entry.text}”`} by ${entry.authorName}`}>
          <span class="choice">
            {#if entry.kind === 'sketch'}<img src={entry.image} alt="" />{:else}<span class="line">“{entry.text}”</span>{/if}
            <span class="by muted">{own ? 'yours' : entry.authorName}{mine === key ? ' · your vote ✓' : ''}</span>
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
