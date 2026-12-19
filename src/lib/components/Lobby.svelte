<script lang="ts">
  import { HorizontalSlider, LineTextBox, NumberBox, SubKeyframe, resize_pause } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import Overlay from './Overlay.svelte';
  import ModeGuide from './guide/ModeGuide.svelte';
  import ListEditor from './ListEditor.svelte';
  import Profile from './Profile.svelte';
  import Account from './Account.svelte';
  import RoleHelp from './RoleHelp.svelte';
  import { DEFAULT_ROLE_LIST, MAX_ROLE_LIST, ROLES, ROLE_IDS, rolesFor, roleSummary, type RoleId } from '../game/werewolf';
  import { accountsEnabled, account } from '../account.svelte';
  import { PLAYLISTS, playlistOf } from '../game/songs';
  import { isTurnGame } from '../game/lists';
  import { session } from '../game/session.svelte';
  import { totalRounds, seatCount, patternLabel, CODE_PATTERN } from '../game/rules';
  import { PRESETS, presetOf, applyPreset, type Preset, type AddOn, type Pattern, type Speed, type Settings } from '../game/types';
  import { LANGUAGES, WORD_TAGS, wordsFor, type WordTag } from '../game/words';
  import { MIN_SIDE, MAX_SIDE } from '../game/images';
  import { brushSlotCount, MAX_BRUSH_SLOTS } from '../sketch/brushSlots';

  let { back }: { back: () => void } = $props();
  /** Name, avatar and sign-in, without leaving the lobby. */
  let editing = $state(false);
  const profileLabel = $derived(accountsEnabled && !account.id ? 'profile & sign in' : 'profile');
  let asking = $state(false), code = $state(''), codeError = $state(''), copied = $state('');
  const shared = $derived(session.shared);
  const host = $derived(session.isHost);
  const settings = $derived(shared?.settings);
  const rounds = $derived(settings && shared ? totalRounds(settings, shared.players.length) : 1);

  function joinWithCode() {
    const value = code.trim();
    if (!CODE_PATTERN.test(value)) { codeError = 'codes are 5 letters, digits, - or _.'; return; }
    asking = false; codeError = '';
    void session.joinCode(value);
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); copied = `${what} copied.`; } catch { copied = `copy failed: ${text}`; }
    setTimeout(() => copied = '', 2500);
  }
  const link = $derived(shared ? `${location.origin}${location.pathname}?join=${shared.code}` : '');
  const seconds = (value: number) => `${value} s`;
  /** The turn modes: guess the word, guess the song. */
  const words = $derived(!!settings && isTurnGame(settings));
  const songs = $derived(settings?.type === 'songs');
  const wolf = $derived(settings?.type === 'werewolf');
  const roleList = $derived<RoleId[]>(settings?.wolfRoles ?? DEFAULT_ROLE_LIST);
  const inPlay = $derived(rolesFor(roleList, shared?.players.length ?? 0));
  const setRoles = (list: RoleId[]) => session.updateSettings({ wolfRoles: list.slice(0, MAX_ROLE_LIST) });
  const roleItems = (on_pick: (role: RoleId) => void, current?: RoleId) => ROLE_IDS.map((id) => ({ id, label: `${ROLES[id].icon} ${ROLES[id].label}${id === current ? ' ✓' : ''}`, on_select: () => on_pick(id) }));
  const preset = $derived(settings ? presetOf(settings) : undefined);
  const typeLabel = $derived(preset?.label ?? 'custom');
  const test = $derived(!!settings?.test);
  const seatTotal = $derived(settings && shared ? seatCount(settings, shared.players.length) : 1);
  const PATTERNS: { id: Pattern; label: string }[] = [{ id: 'alternate', label: 'text and sketch in turn' }, { id: 'sketches', label: 'sketches after the first' }, { id: 'texts', label: 'text only (story)' }];
  const ADD_ONS: { id: AddOn; label: string }[] = [{ id: 'off', label: 'off' }, { id: 'continue', label: 'draw on the last drawing' }, { id: 'gap', label: 'fill a gap in it' }];
  const SPEEDS: { id: Speed; label: string }[] = [{ id: 'steady', label: 'steady' }, { id: 'faster', label: 'faster each round' }, { id: 'slower', label: 'slower each round' }, { id: 'host', label: 'no timer, host ends rounds' }];
  const TEAMS: { id: number; label: string }[] = [{ id: 1, label: 'solo' }, { id: 2, label: 'pairs' }, { id: 3, label: 'threes' }, { id: 4, label: 'fours' }, { id: 0, label: 'everyone together' }];
  /** A choice menu in the house style: the current option carries a ✓. */
  const menu = <T,>(options: { id: T; label: string }[], current: T, key: keyof Settings) =>
    options.map((option) => ({ id: String(option.id), label: option.id === current ? `${option.label} ✓` : option.label, on_select: () => session.updateSettings({ [key]: option.id } as Partial<Settings>) }));
  /** The mode guide: a preset from the menu, or the lobby's current settings. */
  let guideOpen = $state(false), guide = $state<{ title: string; about: string; settings: Settings }>();
  function explain(item?: Preset) {
    if (!settings) return;
    guide = item ? { title: item.label, about: item.about, settings: { ...$state.snapshot(settings), ...applyPreset($state.snapshot(settings), item) } as Settings }
      : { title: typeLabel, about: preset?.about ?? 'a custom mix of modifiers, listed below.', settings: $state.snapshot(settings) as Settings };
    guideOpen = true;
  }
  /** The host switches to a game type; anyone else suggests it to the host. */
  let suggested = $state(''), suggestedTimer: ReturnType<typeof setTimeout> | undefined;
  function choosePreset(item: Preset) {
    if (!settings) return;
    if (host) { session.updateSettings(applyPreset(settings, item)); return; }
    session.suggest(item.id);
    suggested = item.label; clearTimeout(suggestedTimer);
    suggestedTimer = setTimeout(() => suggested = '', 4000);
  }
  const labelOf = <T,>(options: { id: T; label: string }[], current: T) => options.find((option) => option.id === current)?.label ?? String(current);
  const languageLabel = $derived(LANGUAGES.find((language) => language.id === settings?.language)?.label ?? settings?.language);
  const bankSize = $derived(settings ? wordsFor(settings.language, settings.wordTags).length : 0);
  const TAG_LABELS: Record<WordTag, string> = { noun: 'nouns', verb: 'verbs', adj: 'adjectives', acronym: 'acronyms', other: 'other' };
  function toggleTag(tag: WordTag) {
    if (!settings) return;
    const tags = settings.wordTags.includes(tag) ? settings.wordTags.filter((item) => item !== tag) : [...settings.wordTags, tag];
    if (tags.length) session.updateSettings({ wordTags: tags });
  }
  let slope = $state(0);
  $effect(() => { slope = settings?.revealSlope ?? 0; });
</script>

<div class="page">
  {#if session.status !== 'joined'}
    <div class="toolbar"><Control keys="esc" onclick={back}>back</Control><h1>play</h1><span class="spacer"></span><Control onclick={() => editing = true}>{profileLabel}</Control></div>
    {#if session.status === 'connecting'}
      <p aria-live="polite">connecting…</p>
      <Control onclick={() => session.leave()}>cancel</Control>
    {:else}
      <div class="stack choices">
        <Control onclick={() => void session.host()}>host a lobby</Control>
        <Control onclick={() => void session.joinRandom()}>join a random lobby</Control>
        <Control onclick={() => { asking = true; code = ''; codeError = ''; }}>join with code</Control>
      </div>
      {#if session.error}<p class="notice" role="alert">{session.error}</p>{/if}
    {/if}
  {:else if !shared}
    <div class="toolbar"><Control keys="esc" onclick={() => session.leave()}>leave</Control><h1>joining</h1></div>
    <p aria-live="polite">{session.linked ? 'waiting for the lobby…' : 'connecting to the host…'}</p>
  {:else if settings}
    <div class="toolbar">
      <Control keys="esc" onclick={() => session.leave()}>leave lobby</Control>
      <h1>lobby</h1>
      <span class="spacer"></span>
      {#if host}
        <!-- Players' game type suggestions stream in here and fade. -->
        <span class="suggestions" role="log" aria-live="polite" aria-label="suggestions">
          {#each session.suggestions as item (item.id)}<span class="suggestion"><strong>{item.name}</strong> suggests {item.label}</span>{/each}
        </span>
      {/if}
      {#if !session.linked || session.reconnecting}<span class="notice" role="status">reconnecting…</span>{/if}
      <Control onclick={() => editing = true}>{profileLabel}</Control>
    </div>

    <section class="code-row" aria-label="lobby code">
      <span class="muted">code</span> <code class="code">{shared.code}</code>
      <Control onclick={() => void copy(shared.code, 'code')}>copy code</Control>
      <Control onclick={() => void copy(link, 'link')}>copy link</Control>
      <span role="status" class="muted">{copied}</span>
    </section>
    <div class="row">
      {#if host}<Control onclick={() => session.updateSettings({ privateLobby: !settings.privateLobby })} aria-pressed={settings.privateLobby}>private lobby: {settings.privateLobby ? 'on' : 'off'}</Control>
      {:else}<span>private lobby: <strong>{settings.privateLobby ? 'on' : 'off'}</strong></span>{/if}
      <span class="muted">{settings.privateLobby ? 'only players with the code or link can join.' : '“join random” can bring in anyone.'}</span>
    </div>

    <h2>players · {shared.players.length}</h2>
    <ul class="players">
      {#each shared.players as player (player.id)}
        <li>
          <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} />
          <span class="name">{player.name}</span>
          {#if player.id === shared.hostId}<span class="tag">host</span>{/if}
          {#if player.id === session.selfId}<span class="tag muted">you</span>{/if}
          {#if player.away}<span class="tag muted">reconnecting…</span>{/if}
        </li>
      {/each}
    </ul>

    <h2>game</h2>
    <div class="settings" class:readonly={!host}>
      <div class="row">
        <span class="stream-label">type</span>
        <Control class="help" onclick={() => explain()} aria-label={`how ${typeLabel} works`} title={`how ${typeLabel} works`}><span class="help-mark" aria-hidden="true">?</span></Control>
        <!-- Everyone can browse the game types and their guides; a player who isn't the host suggests one instead. -->
        <SubKeyframe label={`game type: ${typeLabel}`}>
          {#snippet children(menu)}
            {#if !host}<p class="muted">only the host changes the game. choose one to suggest it.</p>{/if}
            <ul class="modes">
              {#each PRESETS as item (item.id)}
                <li>
                  <Control class="help" onclick={() => explain(item)} aria-label={`how ${item.label} works`} title={`how ${item.label} works`}><span class="help-mark" aria-hidden="true">?</span></Control>
                  <span class="mode">
                    <Control onclick={() => { choosePreset(item); menu.exit(); }} aria-pressed={item.id === preset?.id}>{item.label}{item.id === preset?.id ? ' ✓' : ''}</Control>
                    <span class="muted mode-about">{item.about}</span>
                  </span>
                </li>
              {/each}
            </ul>
          {/snippet}
        </SubKeyframe>
        {#if suggested}<span class="muted" role="status">suggested {suggested} to the host.</span>{/if}
        <span class="muted">{preset?.about ?? 'a mix of the modifiers below.'}</span>
      </div>
      {#if !test && !wolf}
      <div class="row">
        <span class="stream-label">rounds</span>
        {#if host}
          <NumberBox value={settings.rounds} min={settings.perPlayer ? 0.5 : 1} max={settings.perPlayer ? 4 : 64} step={settings.perPlayer ? 0.5 : 1} width="5ch" label="rounds"
            format={(value) => settings.perPlayer ? `× ${value}` : String(value)} onchange={(value) => session.updateSettings({ rounds: value })} />
          <Control onclick={() => session.updateSettings({ perPlayer: !settings.perPlayer, rounds: 1 })} aria-pressed={settings.perPlayer}>rounds × players: {settings.perPlayer ? 'on' : 'off'}</Control>
        {:else}<strong>{settings.perPlayer ? `× ${settings.rounds} players` : settings.rounds}</strong>{/if}
        {#if words}<span class="muted">= {rounds} {rounds === 1 ? 'turn' : 'turns'} now (one {songs ? 'song' : 'drawing'} each)</span>
        {:else}<span class="muted">= {rounds} {rounds === 1 ? 'round' : 'rounds'} now ({patternLabel(settings)}{seatTotal !== shared.players.length ? `, ${seatTotal} ${seatTotal === 1 ? 'team' : 'teams'}` : ''})</span>{/if}
      </div>
      {/if}
      {#if wolf}
        <div class="row">
          <span class="stream-label">night</span>
          {#if host}<NumberBox value={settings.nightSeconds} min={10} max={300} step={5} width="5ch" label="night seconds" format={seconds} onchange={(value) => session.updateSettings({ nightSeconds: value })} />
          {:else}<strong>{seconds(settings.nightSeconds)}</strong>{/if}
          <span class="stream-label">day (talk & vote)</span>
          {#if host}<NumberBox value={settings.daySeconds} min={20} max={900} step={10} width="5ch" label="day seconds" format={seconds} onchange={(value) => session.updateSettings({ daySeconds: value })} />
          {:else}<strong>{seconds(settings.daySeconds)}</strong>{/if}
        </div>
        <div class="row">
          <span class="stream-label">in play now</span>
          <strong>{roleSummary(inPlay) || 'nobody yet'}</strong>
          {#if !inPlay.includes('werewolf')}<span class="notice">no werewolf yet: the village wins at once.</span>{/if}
        </div>
        <div class="row roles-legend">
          <span class="stream-label">roles</span>
          {#each ROLE_IDS as id (id)}<span class="pair"><span aria-hidden="true">{ROLES[id].icon}</span>{ROLES[id].label}<RoleHelp role={id} /></span>{/each}
        </div>
        <h3>role list</h3>
        <p class="muted">each player who joins adds the next role on the list; players past the end are villagers. roles are dealt at random when the game starts.</p>
        <ol class="role-list">
          {#each roleList as role, index (index)}
            <li class:active={index < shared.players.length}>
              <span class="slot-no muted" title={`added when player ${index + 1} joins`}>{index + 1}</span>
              {#if host}
                <SubKeyframe label={`${ROLES[role].icon} ${ROLES[role].label}`} items={roleItems((next) => setRoles(roleList.map((item, i) => i === index ? next : item)), role)} />
              {:else}<strong><span aria-hidden="true">{ROLES[role].icon}</span> {ROLES[role].label}</strong>{/if}
              <RoleHelp {role} />
              {#if host}<Control onclick={() => setRoles(roleList.filter((_, i) => i !== index))} aria-label={`remove role ${index + 1}`} title="remove"><span aria-hidden="true">✕</span></Control>{/if}
            </li>
          {/each}
        </ol>
        {#if host}
          <div class="row">
            {#if roleList.length < MAX_ROLE_LIST}<SubKeyframe label="add role" items={roleItems((next) => setRoles([...roleList, next]))} />{/if}
            <Control onclick={() => setRoles([...DEFAULT_ROLE_LIST])}>reset role list</Control>
          </div>
        {/if}
      {:else if words}
        {#if songs}
        <div class="row">
          <span class="stream-label">playlist</span>
          {#if host}
            <SubKeyframe label={`playlist: ${playlistOf(settings.playlist).label}`} items={PLAYLISTS.map((list) => ({ id: list.id, label: list.id === settings.playlist ? `${list.label} ✓` : list.label, on_select: () => session.updateSettings({ playlist: list.id }) }))} />
          {:else}<strong>{playlistOf(settings.playlist).label}</strong>{/if}
          <span class="muted">{playlistOf(settings.playlist).songs.length} songs</span>
        </div>
        {:else}
        <div class="row">
          <span class="stream-label">language</span>
          {#if host}
            <SubKeyframe label={`language: ${languageLabel}`} items={LANGUAGES.map((language) => ({ id: language.id, label: language.id === settings.language ? `${language.label} ✓` : language.label, on_select: () => session.updateSettings({ language: language.id }) }))} />
          {:else}<strong>{languageLabel}</strong>{/if}
        </div>
        <div class="row">
          <span class="stream-label">words</span>
          {#each WORD_TAGS as tag (tag)}
            {@const on = settings.wordTags.includes(tag)}
            {#if host}<Control onclick={() => toggleTag(tag)} aria-pressed={on}>{TAG_LABELS[tag]}{on ? ' ✓' : ''}</Control>
            {:else if on}<strong>{TAG_LABELS[tag]}</strong>{/if}
          {/each}
          <span class="muted">{bankSize} words</span>
        </div>
        {/if}
        <ListEditor {settings} {host} />
        <div class="row">
          <span class="stream-label">choices</span>
          {#if host}<NumberBox value={settings.wordChoices} min={1} max={10} step={1} width="4ch" label="word choices" onchange={(value) => session.updateSettings({ wordChoices: value })} />
          {:else}<strong>{settings.wordChoices}</strong>{/if}
          <span class="stream-label">pick time</span>
          {#if host}<NumberBox value={settings.chooseSeconds} min={3} max={120} step={1} width="5ch" label="pick seconds" format={seconds} onchange={(value) => session.updateSettings({ chooseSeconds: value })} />
          {:else}<strong>{seconds(settings.chooseSeconds)}</strong>{/if}
          <span class="stream-label">{songs ? 'play time' : 'draw time'}</span>
          {#if host}<NumberBox value={settings.drawSeconds} min={10} max={900} step={5} width="5ch" label={songs ? 'play seconds' : 'draw seconds'} format={seconds} onchange={(value) => session.updateSettings({ drawSeconds: value })} />
          {:else}<strong>{seconds(settings.drawSeconds)}</strong>{/if}
        </div>
        <div class="row">
          {#if host}<Control onclick={() => session.updateSettings({ showLength: !settings.showLength })} aria-pressed={settings.showLength}>show letter count: {settings.showLength ? 'on' : 'off'}</Control>
          {:else}<span>show letter count: <strong>{settings.showLength ? 'on' : 'off'}</strong></span>{/if}
        </div>
        <div class="row">
          <span class="stream-label" use:resize_pause>reveal slope {settings.revealSlope.toFixed(2)}</span>
          {#if host}<HorizontalSlider bind:value={slope} min={0} max={1} step={0.05} label="reveal slope" onchange={(value) => session.updateSettings({ revealSlope: value })} />{/if}
          <span class="muted">{settings.revealSlope ? `up to ${Math.round(settings.revealSlope * 100)}% of the word shows by the end` : 'no letters revealed'}</span>
        </div>
      {:else}
      {#snippet toggle(key: 'blind' | 'animation' | 'bookend' | 'icebreaker', label: string)}
        {#if host}<Control onclick={() => session.updateSettings({ [key]: !settings[key] })} aria-pressed={settings[key]}>{label}: {settings[key] ? 'on' : 'off'}</Control>
        {:else}<span>{label}: <strong>{settings[key] ? 'on' : 'off'}</strong></span>{/if}
      {/snippet}
      {#if !test}
      <div class="row">
        <span class="stream-label">rounds are</span>
        {#if host}<SubKeyframe label={`rounds: ${labelOf(PATTERNS, settings.pattern)}`} items={menu(PATTERNS, settings.pattern, 'pattern')} />
        {:else}<strong>{labelOf(PATTERNS, settings.pattern)}</strong>{/if}
        {#if settings.pattern !== 'texts'}
          {#if host}<Control onclick={() => session.updateSettings({ firstKind: settings.firstKind === 'text' ? 'sketch' : 'text' })} aria-pressed={settings.firstKind === 'sketch'}>start with: {settings.firstKind === 'text' ? 'writing' : 'drawing'}</Control>
          {:else}<span>start with: <strong>{settings.firstKind === 'text' ? 'writing' : 'drawing'}</strong></span>{/if}
        {/if}
      </div>
      <div class="row">
        <span class="stream-label">from memory</span>
        {#if host}<NumberBox value={settings.peekSeconds} min={0} max={60} step={1} width="5ch" label="peek seconds" format={(value) => value ? `${value} s` : 'off'} onchange={(value) => session.updateSettings({ peekSeconds: value })} />
        {:else}<strong>{settings.peekSeconds ? seconds(settings.peekSeconds) : 'off'}</strong>{/if}
        <span class="muted">{settings.peekSeconds ? 'what came before hides after this long' : 'what came before stays in view'}</span>
      </div>
      <div class="row">
        <span class="stream-label">build on drawings</span>
        {#if host}<SubKeyframe label={`build on drawings: ${labelOf(ADD_ONS, settings.addOn)}`} items={menu(ADD_ONS, settings.addOn, 'addOn')} />
        {:else}<strong>{labelOf(ADD_ONS, settings.addOn)}</strong>{/if}
      </div>
      <div class="row">
        {@render toggle('animation', 'flipbook')}
        {#if settings.animation}
          <span class="stream-label">frame</span>
          {#if host}<NumberBox value={settings.frameMs} min={40} max={2000} step={10} width="6ch" label="frame milliseconds" format={(value) => `${value} ms`} onchange={(value) => session.updateSettings({ frameMs: value })} />
          {:else}<strong>{settings.frameMs} ms</strong>{/if}
        {/if}
        {@render toggle('blind', 'blindfold')}
        {@render toggle('bookend', 'bookends')}
        {@render toggle('icebreaker', 'icebreaker')}
      </div>
      {/if}
      <div class="row">
        <span class="stream-label">teams</span>
        {#if host}<SubKeyframe label={`teams: ${labelOf(TEAMS, settings.teamSize)}`} items={menu(TEAMS, settings.teamSize, 'teamSize')} />
        {:else}<strong>{labelOf(TEAMS, settings.teamSize)}</strong>{/if}
        {#if settings.teamSize !== 1}<span class="muted">teammates share one live canvas</span>{/if}
      </div>
      {#if !test}
      <div class="row">
        <span class="stream-label">timer</span>
        {#if host}<SubKeyframe label={`timer: ${labelOf(SPEEDS, settings.speed)}`} items={menu(SPEEDS, settings.speed, 'speed')} />
        {:else}<strong>{labelOf(SPEEDS, settings.speed)}</strong>{/if}
      </div>
      {/if}
      {#if settings.speed !== 'host'}
      <div class="row">
        <span class="stream-label">text round</span>
        {#if host}<NumberBox value={settings.textSeconds} min={5} max={600} step={5} width="5ch" label="text round seconds" format={seconds} onchange={(value) => session.updateSettings({ textSeconds: value })} />
        {:else}<strong>{seconds(settings.textSeconds)}</strong>{/if}
        <span class="stream-label">sketch round</span>
        {#if host}<NumberBox value={settings.sketchSeconds} min={10} max={900} step={5} width="5ch" label="sketch round seconds" format={seconds} onchange={(value) => session.updateSettings({ sketchSeconds: value })} />
        {:else}<strong>{seconds(settings.sketchSeconds)}</strong>{/if}
        {#if settings.speed !== 'steady'}<span class="muted">(the middle round's length)</span>{/if}
      </div>
      {/if}
      {#if !test}
      <div class="row">
        {#if host}<Control onclick={() => session.updateSettings({ voteArt: !settings.voteArt })} aria-pressed={settings.voteArt}>vote best art: {settings.voteArt ? 'on' : 'off'}</Control>
        {:else}<span>vote best art: <strong>{settings.voteArt ? 'on' : 'off'}</strong></span>{/if}
        {#if settings.voteArt}
          {#if host}<NumberBox value={settings.voteArtSeconds} min={5} max={120} step={0.5} width="5ch" label="art vote seconds" format={seconds} onchange={(value) => session.updateSettings({ voteArtSeconds: value })} />
          {:else}<strong>{seconds(settings.voteArtSeconds)}</strong>{/if}
        {/if}
      </div>
      <div class="row">
        {#if host}<Control onclick={() => session.updateSettings({ votePrompt: !settings.votePrompt })} aria-pressed={settings.votePrompt}>vote best prompt: {settings.votePrompt ? 'on' : 'off'}</Control>
        {:else}<span>vote best prompt: <strong>{settings.votePrompt ? 'on' : 'off'}</strong></span>{/if}
        {#if settings.votePrompt}
          {#if host}<NumberBox value={settings.votePromptSeconds} min={5} max={120} step={0.5} width="5ch" label="prompt vote seconds" format={seconds} onchange={(value) => session.updateSettings({ votePromptSeconds: value })} />
          {:else}<strong>{seconds(settings.votePromptSeconds)}</strong>{/if}
        {/if}
      </div>
      {/if}
      {/if}
      {#if !songs && !wolf}
      <div class="row">
        <span class="stream-label">canvas</span>
        {#if host}
          <NumberBox value={settings.canvasWidth} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label="canvas width" format={(value) => `${value} w`} onchange={(value) => session.updateSettings({ canvasWidth: value })} />
          <span aria-hidden="true">×</span>
          <NumberBox value={settings.canvasHeight} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label="canvas height" format={(value) => `${value} h`} onchange={(value) => session.updateSettings({ canvasHeight: value })} />
          <Control onclick={() => session.updateSettings({ canvasWidth: 4096, canvasHeight: 3072 })}>reset canvas</Control>
        {:else}<strong>{settings.canvasWidth} × {settings.canvasHeight} px</strong>{/if}
      </div>
      <div class="row">
        <span class="stream-label">brush slots</span>
        {#if host}<NumberBox value={brushSlotCount(settings.brushSlots)} min={1} max={MAX_BRUSH_SLOTS} step={1} width="3ch" label="brush slots" onchange={(value) => session.updateSettings({ brushSlots: brushSlotCount(value) })} />
        {:else}<strong>{brushSlotCount(settings.brushSlots)}</strong>{/if}
        <span class="muted">each slot keeps its own color, brush type, size and opacity</span>
      </div>
      {/if}
    </div>

    <div class="row start">
      {#if host}<Control onclick={() => session.start()}>start game</Control>
        {#if shared.players.length < 2}<span class="muted">tip: share the code. you can also play solo to try it out.</span>{/if}
      {:else}<span class="muted">waiting for {shared.players.find((player) => player.id === shared.hostId)?.name ?? 'the host'} to start…</span>{/if}
    </div>
  {/if}
</div>

{#if guide}<ModeGuide bind:open={guideOpen} title={guide.title} about={guide.about} settings={guide.settings} />{/if}

<Overlay bind:open={editing} label="profile">
  <h2>profile</h2>
  <Profile />
  {#if accountsEnabled}<Account />{/if}
  <div class="row"><Control keys="esc" onclick={() => editing = false}>done</Control></div>
</Overlay>

<Overlay bind:open={asking} label="join with code">
  <h2>join with code</h2>
  <div class="row">
    <LineTextBox bind:value={code} label="lobby code" placeholder="AbC-9" maxlength={5} onexit={(_, reason) => { if (reason !== 'outside' && code.trim()) joinWithCode(); }} />
  </div>
  {#if codeError}<p class="notice" role="alert">{codeError}</p>{/if}
  <div class="row">
    <Control onclick={joinWithCode}>join</Control>
    <Control keys="esc" onclick={() => asking = false}>cancel</Control>
  </div>
</Overlay>

<style>
  .choices { margin-top: calc(var(--min-box) / 2); }
  .suggestions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0 1ch; min-width: 0; }
  .suggestion { animation: suggestion 8s linear forwards; white-space: nowrap; }
  @keyframes suggestion { 0% { opacity: 0; } 4%, 85% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .suggestion { animation: none; } }
  .code-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3ch .8ch; margin: calc(var(--min-box) / 3) 0; }
  .code { font-size: calc(var(--min-box) * .8); font-weight: 700; letter-spacing: .12em; padding: 0 .4ch; border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .players { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 4); }
  .players li { display: inline-flex; align-items: center; gap: .6ch; padding: 4px 10px 4px 4px; border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--tertiary) 60%, transparent); animation: pop .3s ease-out; }
  .name { font-weight: 600; max-width: 16ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { font-size: .8em; padding: 0 .5ch; border-radius: 4px; background: color-mix(in srgb, var(--accent) 35%, transparent); }
  .start { margin-top: calc(var(--min-box) / 2); }
  .modes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--min-box) / 6); }
  .modes li { display: flex; align-items: flex-start; gap: .6ch; }
  .mode { display: flex; flex-direction: column; min-width: 0; }
  .mode-about { font-size: .85em; padding-inline: .5ch; }
  :global(.help) { flex: none; }
  :global(.help button) { border-radius: 999px; white-space: nowrap; }
  /* Keyflow wraps a button's shortcut and label when tight; keep the ? beside its shortcut. */
  :global(.help .button) { flex-wrap: nowrap; }
  .help-mark { display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border-radius: 50%; border: 2px solid currentColor; font-weight: 800; font-size: .85em; line-height: 1; }
  .role-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--min-box) * 8.5), 1fr)); gap: 2px calc(var(--min-box) / 4); }
  .role-list li { display: flex; align-items: center; gap: .5ch; padding: 0 6px; border-radius: 10px; opacity: .6; }
  .role-list li.active { opacity: 1; background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .role-list li :global(button) { white-space: nowrap; }
  .slot-no { min-width: 2.5ch; text-align: right; font-variant-numeric: tabular-nums; }
  .roles-legend { gap: calc(var(--min-box) / 6) calc(var(--min-box) / 2); }
  @keyframes pop { from { transform: scale(.7); opacity: 0; } }
</style>
