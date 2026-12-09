<script lang="ts">
  import { HorizontalSlider, LineTextBox, NumberBox, SubKeyframe } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import Overlay from './Overlay.svelte';
  import { session } from '../game/session.svelte';
  import { totalRounds, CODE_PATTERN } from '../game/rules';
  import { GAME_TYPES } from '../game/types';
  import { LANGUAGES, WORD_TAGS, wordsFor, type WordTag } from '../game/words';
  import { MIN_SIDE, MAX_SIDE } from '../game/images';

  let { back }: { back: () => void } = $props();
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
  const words = $derived(settings?.type === 'words');
  const typeLabel = $derived(GAME_TYPES.find((type) => type.id === settings?.type)?.label ?? settings?.type);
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
    <div class="toolbar"><Control keys="esc" onclick={back}>back</Control><h1>play</h1></div>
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
      {#if !session.linked}<span class="notice" role="status">reconnecting…</span>{/if}
    </div>

    <section class="code-row" aria-label="lobby code">
      <span class="muted">code</span> <code class="code">{shared.code}</code>
      <Control onclick={() => void copy(shared.code, 'code')}>copy code</Control>
      <Control onclick={() => void copy(link, 'link')}>copy link</Control>
      <span role="status" class="muted">{copied}</span>
    </section>

    <h2>players · {shared.players.length}</h2>
    <ul class="players">
      {#each shared.players as player (player.id)}
        <li>
          <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} />
          <span class="name">{player.name}</span>
          {#if player.id === shared.hostId}<span class="tag">host</span>{/if}
          {#if player.id === session.selfId}<span class="tag muted">you</span>{/if}
        </li>
      {/each}
    </ul>

    <h2>game</h2>
    <div class="settings" class:readonly={!host}>
      <div class="row">
        <span class="stream-label">type</span>
        {#if host}
          <SubKeyframe label={`game type: ${typeLabel}`} items={GAME_TYPES.map((type) => ({ id: type.id, label: type.id === settings.type ? `${type.label} ✓` : type.label, on_select: () => session.updateSettings({ type: type.id }) }))} />
        {:else}<strong>{typeLabel}</strong>{/if}
      </div>
      <div class="row">
        <span class="stream-label">rounds</span>
        {#if host}
          <NumberBox value={settings.rounds} min={settings.perPlayer ? 0.5 : 1} max={settings.perPlayer ? 4 : 64} step={settings.perPlayer ? 0.5 : 1} width="5ch" label="rounds"
            format={(value) => settings.perPlayer ? `× ${value}` : String(value)} onchange={(value) => session.updateSettings({ rounds: value })} />
          <Control onclick={() => session.updateSettings({ perPlayer: !settings.perPlayer, rounds: 1 })} aria-pressed={settings.perPlayer}>rounds × players: {settings.perPlayer ? 'on' : 'off'}</Control>
        {:else}<strong>{settings.perPlayer ? `× ${settings.rounds} players` : settings.rounds}</strong>{/if}
        {#if words}<span class="muted">= {rounds} {rounds === 1 ? 'turn' : 'turns'} now (one drawing each)</span>
        {:else}<span class="muted">= {rounds} {rounds === 1 ? 'round' : 'rounds'} now (text, sketch, text…)</span>{/if}
      </div>
      {#if words}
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
        <div class="row">
          <span class="stream-label">choices</span>
          {#if host}<NumberBox value={settings.wordChoices} min={1} max={10} step={1} width="4ch" label="word choices" onchange={(value) => session.updateSettings({ wordChoices: value })} />
          {:else}<strong>{settings.wordChoices}</strong>{/if}
          <span class="stream-label">pick time</span>
          {#if host}<NumberBox value={settings.chooseSeconds} min={3} max={120} step={1} width="5ch" label="pick seconds" format={seconds} onchange={(value) => session.updateSettings({ chooseSeconds: value })} />
          {:else}<strong>{seconds(settings.chooseSeconds)}</strong>{/if}
          <span class="stream-label">draw time</span>
          {#if host}<NumberBox value={settings.drawSeconds} min={10} max={900} step={5} width="5ch" label="draw seconds" format={seconds} onchange={(value) => session.updateSettings({ drawSeconds: value })} />
          {:else}<strong>{seconds(settings.drawSeconds)}</strong>{/if}
        </div>
        <div class="row">
          {#if host}<Control onclick={() => session.updateSettings({ showLength: !settings.showLength })} aria-pressed={settings.showLength}>show letter count: {settings.showLength ? 'on' : 'off'}</Control>
          {:else}<span>show letter count: <strong>{settings.showLength ? 'on' : 'off'}</strong></span>{/if}
        </div>
        <div class="row">
          <span class="stream-label">reveal slope {settings.revealSlope.toFixed(2)}</span>
          {#if host}<HorizontalSlider bind:value={slope} min={0} max={1} step={0.05} label="reveal slope" onchange={(value) => session.updateSettings({ revealSlope: value })} />{/if}
          <span class="muted">{settings.revealSlope ? `up to ${Math.round(settings.revealSlope * 100)}% of the word shows by the end` : 'no letters revealed'}</span>
        </div>
      {:else}
      <div class="row">
        <span class="stream-label">text round</span>
        {#if host}<NumberBox value={settings.textSeconds} min={5} max={600} step={5} width="5ch" label="text round seconds" format={seconds} onchange={(value) => session.updateSettings({ textSeconds: value })} />
        {:else}<strong>{seconds(settings.textSeconds)}</strong>{/if}
        <span class="stream-label">sketch round</span>
        {#if host}<NumberBox value={settings.sketchSeconds} min={10} max={900} step={5} width="5ch" label="sketch round seconds" format={seconds} onchange={(value) => session.updateSettings({ sketchSeconds: value })} />
        {:else}<strong>{seconds(settings.sketchSeconds)}</strong>{/if}
      </div>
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
      <div class="row">
        <span class="stream-label">canvas</span>
        {#if host}
          <NumberBox value={settings.canvasWidth} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label="canvas width" format={(value) => `${value} w`} onchange={(value) => session.updateSettings({ canvasWidth: value })} />
          <span aria-hidden="true">×</span>
          <NumberBox value={settings.canvasHeight} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label="canvas height" format={(value) => `${value} h`} onchange={(value) => session.updateSettings({ canvasHeight: value })} />
          <Control onclick={() => session.updateSettings({ canvasWidth: 4096, canvasHeight: 3072 })}>reset canvas</Control>
        {:else}<strong>{settings.canvasWidth} × {settings.canvasHeight} px</strong>{/if}
      </div>
    </div>

    <div class="row start">
      {#if host}<Control onclick={() => session.start()}>start game</Control>
        {#if shared.players.length < 2}<span class="muted">tip: share the code. you can also play solo to try it out.</span>{/if}
      {:else}<span class="muted">waiting for {shared.players.find((player) => player.id === shared.hostId)?.name ?? 'the host'} to start…</span>{/if}
    </div>
  {/if}
</div>

<Overlay bind:open={asking} label="join with code">
  <h2>join with code</h2>
  <div class="row">
    <LineTextBox bind:value={code} label="lobby code" placeholder="AbC-9" maxlength={5} onexit={() => { if (code.trim()) joinWithCode(); }} />
  </div>
  {#if codeError}<p class="notice" role="alert">{codeError}</p>{/if}
  <div class="row">
    <Control onclick={joinWithCode}>join</Control>
    <Control keys="esc" onclick={() => asking = false}>cancel</Control>
  </div>
</Overlay>

<style>
  .choices { margin-top: calc(var(--min-box) / 2); }
  .code-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3ch .8ch; margin: calc(var(--min-box) / 3) 0; }
  .code { font-size: calc(var(--min-box) * .8); font-weight: 700; letter-spacing: .12em; padding: 0 .4ch; border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .players { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 4); }
  .players li { display: inline-flex; align-items: center; gap: .6ch; padding: 4px 10px 4px 4px; border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--tertiary) 60%, transparent); animation: pop .3s ease-out; }
  .name { font-weight: 600; max-width: 16ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { font-size: .8em; padding: 0 .5ch; border-radius: 4px; background: color-mix(in srgb, var(--accent) 35%, transparent); }
  .start { margin-top: calc(var(--min-box) / 2); }
  @keyframes pop { from { transform: scale(.7); opacity: 0; } }
</style>
