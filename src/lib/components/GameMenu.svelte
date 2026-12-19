<script lang="ts">
  import { SubKeyframe, TextBox, type TextBoxController } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import { GAME_TAGS, PRESETS, type GameTag, type Preset } from '../game/types';
  import { search } from '../game/search';

  /**
   * The game type menu, an array searchable selection: search by name (/), narrow by tags, and a (?) beside each
   * game for its guide. Everyone can browse; the lobby decides what choosing does (switch, or suggest to the host).
   */
  let { label, current, host, explain, choose }: { label: string; current?: string; host: boolean; explain: (item: Preset) => void; choose: (item: Preset) => void } = $props();
  let query = $state(''), tags = $state(new Set<GameTag>()), box = $state<TextBoxController>(), screen = $state<SubKeyframe>();
  const results = $derived(search(PRESETS, query, (item) => [item.label, item.tags.join(' '), item.about]).filter((item) => [...tags].every((tag) => item.tags.includes(tag))));
  function toggle(tag: GameTag) {
    const next = new Set(tags);
    if (!next.delete(tag)) next.add(tag);
    tags = next;
  }
  function pick(item: Preset) { choose(item); screen?.exit(); }
  // Enter in the search box picks the first match instead of adding a line.
  $effect(() => {
    if (!query.includes('\n')) return;
    query = query.replace(/\n/g, '');
    const first = query.trim() ? results[0] : undefined;
    void box?.exit().then(() => { if (first) pick(first); });
  });
</script>

<SubKeyframe bind:this={screen} {label}>
  {#snippet children(menu)}
    {#if !host}<p class="muted">only the host changes the game. choose one to suggest it.</p>{/if}
    <div class="search"><TextBox bind:this={box} bind:value={query} label="search games" placeholder="search games" rows={1} wrap="off" enterTrigger="/" /></div>
    <div class="row" role="group" aria-label="tags">
      {#each GAME_TAGS as tag (tag)}
        <Control onclick={() => toggle(tag)} disabled={!menu.active} aria-pressed={tags.has(tag)}>{tags.has(tag) ? '✓ ' : ''}{tag}</Control>
      {/each}
    </div>
    <p class="muted" role="status">{results.length} of {PRESETS.length} games</p>
    {#if results.length}
      <ul class="modes" aria-label="games">
        {#each results as item (item.id)}
          <li class:current={item.id === current}>
            <Control class="help" onclick={() => explain(item)} disabled={!menu.active} aria-label={`how ${item.label} works`} title={`how ${item.label} works`}><span class="help-mark" aria-hidden="true">?</span></Control>
            <span class="mode">
              <Control onclick={() => pick(item)} disabled={!menu.active} aria-pressed={item.id === current}>{item.label}{item.id === current ? ' ✓' : ''}</Control>
              <span class="muted mode-about">{item.about} <span class="mode-tags">· {item.tags.join(', ')}</span></span>
            </span>
          </li>
        {/each}
      </ul>
    {:else}<p>no game matches. try fewer words or tags.</p>{/if}
  {/snippet}
</SubKeyframe>

<style>
  .search :global(.keyflow-textbox), .search :global(textarea) { width: 100%; box-sizing: border-box; }
  .modes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--min-box) / 6); }
  .modes li { display: flex; align-items: flex-start; gap: .6ch; padding: 2px 6px; border-radius: 10px; }
  .modes li.current { background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .mode { display: flex; flex-direction: column; min-width: 0; }
  .mode-about { font-size: .85em; padding-inline: .5ch; }
  .mode-tags { white-space: nowrap; }
  .help-mark { display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border-radius: 50%; border: 2px solid currentColor; font-weight: 800; font-size: .85em; line-height: 1; }
</style>
