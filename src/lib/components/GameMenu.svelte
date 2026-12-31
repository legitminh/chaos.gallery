<script lang="ts">
  import { SubKeyframe, TextBox, localized, say, type TextBoxController } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { GAME_TAGS, GAME_TAG_LABELS, PRESETS, type GameTag, type Preset } from '../game/types';
  import { search } from '../game/search';

  /**
   * The game type menu, an array searchable selection: search by name (/), narrow by tags, and a (?) beside each
   * game for its guide. Everyone can browse; the lobby decides what choosing does (switch, or suggest to the host).
   */
  let { label, current, host, explain, choose }: { label: string; current?: string; host: boolean; explain: (item: Preset) => void; choose: (item: Preset) => void } = $props();
  let query = $state(''), tags = $state(new Set<GameTag>()), box = $state<TextBoxController>(), screen = $state<SubKeyframe>();
  const t = $derived(localized({
    en: { onlyHost: 'only the host changes the game. choose one to suggest it.', search: 'search games', tags: 'tags', count: '{shown} of {total} games', games: 'games', how: 'how {game} works', none: 'no game matches. try fewer words or tags.' },
    vi: { onlyHost: 'chỉ chủ phòng mới đổi được trò chơi. chọn một trò để gợi ý cho chủ phòng.', search: 'tìm trò chơi', tags: 'thẻ', count: '{shown} trên {total} trò chơi', games: 'trò chơi', how: 'cách chơi {game}', none: 'không có trò nào khớp. hãy bớt từ hoặc bớt thẻ.' },
    zh: { onlyHost: '只有房主可以更换游戏。选一个推荐给房主。', search: '搜索游戏', tags: '标签', count: '{total} 个游戏中的 {shown} 个', games: '游戏', how: '{game}怎么玩', none: '没有匹配的游戏。试试减少关键词或标签。' },
    'zh-Hant': { onlyHost: '只有房主可以更換遊戲。選一個推薦給房主。', search: '搜尋遊戲', tags: '標籤', count: '{total} 個遊戲中的 {shown} 個', games: '遊戲', how: '{game}怎麼玩', none: '沒有符合的遊戲。試試減少關鍵字或標籤。' }
  }));
  // Search the names in this language and in English, so either finds a game.
  const results = $derived(search(PRESETS, query, (item) => [say(item.label), item.label.en, item.tags.map((tag) => say(GAME_TAG_LABELS[tag])).join(' '), say(item.about)]).filter((item) => [...tags].every((tag) => item.tags.includes(tag))));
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
    {#if !host}<p class="muted">{t.onlyHost}</p>{/if}
    <div class="search"><TextBox bind:this={box} bind:value={query} label={t.search} placeholder={t.search} rows={1} wrap="off" enterTrigger="/" /></div>
    <div class="row" role="group" aria-label={t.tags}>
      {#each GAME_TAGS as tag (tag)}
        <Control onclick={() => toggle(tag)} disabled={!menu.active} aria-pressed={tags.has(tag)}>{tags.has(tag) ? '✓ ' : ''}{say(GAME_TAG_LABELS[tag])}</Control>
      {/each}
    </div>
    <p class="muted" role="status">{say(t.count, { shown: results.length, total: PRESETS.length })}</p>
    {#if results.length}
      <ul class="modes" aria-label={t.games}>
        {#each results as item (item.id)}
          <li class:current={item.id === current}>
            <Control class="help" onclick={() => explain(item)} disabled={!menu.active} aria-label={say(t.how, { game: say(item.label) })} title={say(t.how, { game: say(item.label) })}><span class="help-mark" aria-hidden="true">?</span></Control>
            <span class="mode">
              <Control onclick={() => pick(item)} disabled={!menu.active} aria-pressed={item.id === current}>{say(item.label)}{item.id === current ? ' ✓' : ''}</Control>
              <span class="muted mode-about">{say(item.about)} <span class="mode-tags">· {item.tags.map((tag) => say(GAME_TAG_LABELS[tag])).join(say({ en: ', ', zh: '、' }))}</span></span>
            </span>
          </li>
        {/each}
      </ul>
    {:else}<p>{t.none}</p>{/if}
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
