<script lang="ts">
  import { ExitButton, LineTextBox } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Avatar from './Avatar.svelte';
  import Timer from './Timer.svelte';
  import Overlay from './Overlay.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import RoleHelp from './RoleHelp.svelte';
  import WolfChat from './WolfChat.svelte';
  import { session } from '../game/session.svelte';
  import { MAX_NOTE, ROLES } from '../game/werewolf';
  import type { Phase } from '../game/types';

  type WolfPhase = Extract<Phase, { name: 'night' | 'dawn' | 'day' | 'verdict' | 'hunt' | 'wolfEnd' }>;
  /** A werewolf game: the players in a circle, what happens now in the middle, and the chat beside. */
  let { phase }: { phase: WolfPhase } = $props();

  const shared = $derived(session.shared!);
  const wolf = $derived(shared.wolf!);
  const me = $derived(session.selfId);
  const self = $derived(session.wolfSelf);
  const night = $derived(phase.name === 'night');
  const over = $derived(phase.name === 'wolfEnd');
  const iLive = $derived(session.alive(me));
  const role = $derived(self ? ROLES[self.role] : undefined);
  /** Tonight's pick (only once the host confirmed it, for this night). */
  const myPick = $derived(phase.name === 'night' && self?.night === phase.night ? self.pick : undefined);
  const isWolf = $derived(self?.role === 'werewolf');
  const seats = $derived(shared.order.map((id) => ({ id, name: session.nameOf(id), here: !!session.player(id), dead: wolf.dead.includes(id) || !session.player(id) })));
  const size = $derived(seats.length <= 6 ? 1.7 : seats.length <= 9 ? 1.35 : seats.length <= 13 ? 1.05 : .85);
  const voteCount = $derived.by(() => {
    const counts: Record<string, number> = {};
    for (const [voter, target] of Object.entries(wolf.votes)) if (session.alive(voter)) counts[target] = (counts[target] ?? 0) + 1;
    return counts;
  });
  const deadline = $derived('deadline' in phase ? session.local(phase.deadline) : 0);
  let leaving = $state(false);
  const an = (word: string) => /^[aeiou]/.test(word) ? 'an' : 'a';
  let chat = $state<ReturnType<typeof WolfChat>>();

  const title = $derived.by(() => {
    switch (phase.name) {
      case 'night': return `🌙 night ${phase.night}`;
      case 'dawn': return `🌅 dawn`;
      case 'day': return `☀️ day ${phase.day}`;
      case 'verdict': return '⚖️ the verdict';
      case 'hunt': return '🏹 the hunter';
      case 'wolfEnd': return phase.winner === 'village' ? '🎉 the village wins' : '🐺 the werewolves win';
    }
  });

  /** What this player can do to `id` right now from the player menu. */
  function nightAction(id: string) {
    if (!night || !iLive || !self || !role?.verb || !session.alive(id)) return undefined;
    if (self.role === 'werewolf' && (self.allies.includes(id) || id === me)) return undefined;
    if (self.role === 'seer' && (id === me || !!myPick)) return undefined;
    if (self.role === 'priest' && self.lastBlessed === id) return undefined;
    return `${role.verb} ${id === me ? 'yourself' : session.nameOf(id)}`;
  }
  const canVote = (id: string) => phase.name === 'day' && iLive && id !== me && session.alive(id);
  const canShoot = (id: string) => phase.name === 'hunt' && phase.hunter === me && id !== me && session.alive(id);

  const instruction = $derived.by(() => {
    if (over) return '';
    if (phase.name === 'hunt' && phase.hunter === me) return 'you’re dying. tap a player to shoot them.';
    if (!iLive) return 'you are dead. watch, and talk with the other dead.';
    if (phase.name === 'night') {
      if (!self) return 'waiting for your role…';
      if (self.role === 'werewolf') return myPick ? `you picked ${session.nameOf(myPick)}. you can change your pick until the night ends.` : 'tap a player to pick your victim. werewolves can talk in the chat.';
      if (self.role === 'seer') return myPick ? `${session.nameOf(myPick)} ${self.seen[myPick] ? 'is a werewolf!' : 'is not a werewolf.'}` : 'tap a player to see whether they are a werewolf.';
      if (self.role === 'priest') return myPick ? `you bless ${myPick === me ? 'yourself' : session.nameOf(myPick)}. you can change it until the night ends.` : 'tap a player to protect them tonight.';
      return 'you sleep through the night.';
    }
    if (phase.name === 'day') return wolf.votes[me] ? `you vote for ${session.nameOf(wolf.votes[me])}. tap someone to change it.` : 'talk it over. tap a player to vote.';
    if (phase.name === 'hunt') return phase.hunter === me ? 'you’re dying. tap a player to shoot them.' : `${session.nameOf(phase.hunter)} takes aim…`;
    return '';
  });

  // ------------------------------------------------------------------ player menu
  let menuFor = $state(''), menuOpen = $state(false);
  let privateText = $state(''), publicText = $state('');
  function openMenu(id: string) {
    menuFor = id; privateText = session.wolfNotes[id] ?? ''; publicText = wolf.notes[id]?.[me] ?? '';
    menuOpen = true;
  }
  function act(run: () => void) { run(); menuOpen = false; }
  function savePrivate() { session.notePrivately(menuFor, privateText); }
  function savePublic() { if ((wolf.notes[menuFor]?.[me] ?? '') !== publicText.trim()) session.annotate(menuFor, publicText); }

  const chatDisabled = $derived(!over && iLive && night && !isWolf);
  const chatPlaceholder = $derived(over ? 'say something' : !iLive ? 'talk with the dead' : night ? (isWolf ? 'whisper to wolves' : 'everyone is asleep…') : 'say something, @ to mention');
</script>

{#snippet seat(item: typeof seats[number], index: number)}
  {@const angle = (index / seats.length) * Math.PI * 2 - Math.PI / 2}
  {@const revealed = wolf.revealed[item.id]}
  {@const ally = night && iLive && isWolf && self?.allies.includes(item.id)}
  {@const seen = night && self?.role === 'seer' ? self.seen[item.id] : undefined}
  {@const wolfPickers = night && isWolf ? Object.entries(self?.wolfPicks ?? {}).filter(([, target]) => target === item.id).length : 0}
  {@const votes = voteCount[item.id] ?? 0}
  {@const voted = !over && phase.name !== 'night' && session.alive(item.id) ? wolf.votes[item.id] : undefined}
  {@const notes = Object.entries(wolf.notes[item.id] ?? {})}
  <div class="seat" class:dead={item.dead} class:me={item.id === me} class:picked={myPick === item.id || wolf.votes[me] === item.id} class:ally
    style:left={`${50 + 39 * Math.cos(angle)}%`} style:top={`${50 + 39 * Math.sin(angle)}%`} style:--size={size}>
    <Control class="seat-button" onclick={() => openMenu(item.id)} aria-label={`${item.name}${item.dead ? ', dead' : ''}: options`}>
      <span class="portrait">
        <Avatar id={item.id} name={item.name} src={session.avatars[item.id]} {size} />
        {#if revealed}<span class="badge role" title={ROLES[revealed].label}>{ROLES[revealed].icon}</span>
        {:else if ally}<span class="badge role" title="werewolf">🐺</span>{/if}
        {#if seen !== undefined}<span class="badge seen" title={seen ? 'a werewolf' : 'not a werewolf'}>{seen ? '🐺' : '✓'}</span>{/if}
        {#if votes}<span class="badge votes" title={`${votes} ${votes === 1 ? 'vote' : 'votes'}`}>{votes}</span>{/if}
        {#if wolfPickers}<span class="badge votes wolfish" title="werewolves picking them">🐺{wolfPickers > 1 ? wolfPickers : ''}</span>{/if}
      </span>
    </Control>
    <span class="name">{item.name}{item.id === me ? ' (you)' : ''}</span>
    {#if !item.here}<span class="sub muted">left</span>
    {:else if voted}<span class="sub">🗳 {session.nameOf(voted)}</span>{/if}
    {#if session.wolfNotes[item.id]}<span class="sub note private" title="your private note">📝 {session.wolfNotes[item.id]}</span>{/if}
    {#each notes.slice(0, 2) as [author, text] (author)}<span class="sub note" title={`${session.nameOf(author)}: ${text}`}><strong>{session.nameOf(author)}:</strong> {text}</span>{/each}
    {#if notes.length > 2}<span class="sub muted">+{notes.length - 2} notes</span>{/if}
  </div>
{/snippet}

<div class="wolf-game" class:night>
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>leave</Control>
    {#if deadline}<Timer {deadline} />{/if}
    <h1>{title}</h1>
    <span class="spacer"></span>
    {#if session.isHost && (phase.name === 'day' || phase.name === 'night')}<Control onclick={() => session.endWolfPhase()}>end {phase.name} now</Control>{/if}
    {#if session.isHost && over}<Control onclick={() => session.backToLobby()}>back to lobby</Control>{/if}
  </div>
  <div class="body">
    <div class="stage">
      <div class="circle" style:--count={seats.length}>
        {#each seats as item, index (item.id)}{@render seat(item, index)}{/each}
        <div class="center">
          {#if night && iLive && role && self}
            <div class="role-card" aria-label="your role">
              <span class="role-icon" aria-hidden="true">{role.icon}</span>
              <span>you are {an(role.label)} <strong>{role.label}</strong></span>
              <RoleHelp role={self.role} />
            </div>
            {#if isWolf && self.allies.length}<p class="muted small">fellow werewolves: {self.allies.map((id) => session.nameOf(id)).join(', ')}</p>{/if}
          {/if}
          {#if instruction}<p class="instruction" aria-live="polite">{instruction}</p>{/if}
          {#if phase.name !== 'night' && wolf.news.length}
            <div class="news" aria-live="polite">{#each wolf.news as line, i (i)}<p>{line}</p>{/each}</div>
          {/if}
        </div>
      </div>
    </div>
    <div class="side">
      <WolfChat bind:this={chat} disabled={chatDisabled} placeholder={chatPlaceholder} />
    </div>
  </div>
</div>

<Overlay bind:open={menuOpen} label={`${session.nameOf(menuFor)}: options`}>
  {@const target = menuFor}
  {@const revealed = wolf.revealed[target]}
  {@const action = nightAction(target)}
  <div class="menu-head">
    <Avatar id={target} name={session.nameOf(target)} src={session.avatars[target]} size={1.2} />
    <h2>{session.nameOf(target)}{target === me ? ' (you)' : ''}</h2>
  </div>
  {#if revealed}<p class="row">{session.alive(target) ? 'is' : 'was'} {an(ROLES[revealed].label)} <strong>{ROLES[revealed].icon} {ROLES[revealed].label}</strong><RoleHelp role={revealed} /></p>
  {:else if wolf.dead.includes(target) || !session.player(target)}<p class="muted">out of the game.</p>{/if}
  {#if Object.keys(wolf.notes[target] ?? {}).length}
    <ul class="note-list">{#each Object.entries(wolf.notes[target] ?? {}) as [author, text] (author)}<li><strong>{session.nameOf(author)}:</strong> {text}</li>{/each}</ul>
  {/if}
  <div class="row">
    {#if target !== me}<Control onclick={() => act(() => chat?.mention(session.nameOf(target)))}>mention</Control>{/if}
    {#if canVote(target)}
      {#if wolf.votes[me] === target}<Control onclick={() => act(() => session.dayVote(''))}>take back vote</Control>
      {:else}<Control onclick={() => act(() => session.dayVote(target))}>vote {session.nameOf(target)}</Control>{/if}
    {/if}
    {#if action}<Control onclick={() => act(() => session.wolfAct(target))}>{action}</Control>{/if}
    {#if canShoot(target)}<Control onclick={() => act(() => session.shoot(target))}>shoot {session.nameOf(target)}</Control>{/if}
  </div>
  <div class="row annotate">
    <span class="stream-label">private note</span>
    <LineTextBox bind:value={privateText} label="private note" placeholder="only you see this" maxlength={MAX_NOTE} onexit={savePrivate} />
  </div>
  <div class="row annotate">
    <span class="stream-label">public note</span>
    <LineTextBox bind:value={publicText} label="public note" placeholder="everyone sees it" maxlength={MAX_NOTE} onexit={savePublic} />
  </div>
  <div class="row"><ExitButton label="done" on_close={() => { savePrivate(); savePublic(); menuOpen = false; }} /></div>
</Overlay>

<ConfirmLeave bind:open={leaving} message="leave the game? you will count as dead from now on." onconfirm={() => session.leave()} />

<style>
  .wolf-game { display: flex; flex-direction: column; height: 100dvh; overflow: hidden; padding: 0 max(16px, calc(var(--min-box) / 3)); transition: background .8s; }
  .body { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 32%); gap: calc(var(--min-box) / 3); padding: calc(var(--min-box) / 4) 0; }
  .stage { min-height: 0; display: grid; place-items: center; border-radius: 16px; overflow: hidden; transition: background .8s, color .8s;
    background: color-mix(in srgb, var(--accent) 14%, var(--background)); container-type: size; }
  .night .stage { background: #161a33; color: #e6e8ff; }
  .circle { position: relative; width: min(100cqw, 100cqh); height: min(100cqw, 100cqh); }
  .seat { position: absolute; transform: translate(-50%, calc(var(--min-box) * var(--size) * -.5)); display: flex; flex-direction: column; align-items: center; gap: 1px;
    width: calc(var(--min-box) * max(2.6, var(--size) * 1.9)); text-align: center; transition: opacity .4s, filter .4s; }
  .seat.dead { opacity: .45; filter: grayscale(1); }
  .seat :global(.seat-button button) { padding: 0; border-radius: 50%; }
  .portrait { position: relative; display: inline-grid; border-radius: 50%; transition: box-shadow .2s; }
  .seat.me .portrait { box-shadow: 0 0 0 3px var(--primary); }
  .seat.ally .portrait { box-shadow: 0 0 0 3px #c1121f; }
  .seat.picked .portrait { box-shadow: 0 0 0 4px var(--accent-2), 0 0 18px var(--accent-2); }
  .badge { position: absolute; display: grid; place-items: center; min-width: 1.5em; height: 1.5em; padding: 0 .3em; border-radius: 999px; font-size: calc(var(--min-box) * .46); font-weight: 800; line-height: 1;
    background: var(--background); color: var(--primary); box-shadow: 0 1px 4px rgb(0 0 0 / .3); }
  .badge.role { top: -4px; left: -6px; }
  .badge.seen { bottom: -4px; left: -6px; }
  .badge.votes { top: -4px; right: -6px; background: var(--accent-2); color: #fff; animation: pop .3s ease-out; }
  .badge.wolfish { top: auto; bottom: -4px; background: #c1121f; }
  .name { font-weight: 700; font-size: calc(var(--min-box) * .45); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sub { font-size: calc(var(--min-box) * .36); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.25; }
  .note { opacity: .85; }
  .note.private { font-style: italic; }
  .center { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 46%; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
  .center p { margin: 0; line-height: 1.35; }
  .role-card { display: flex; align-items: center; gap: .6ch; padding: 4px 12px; border-radius: 999px; background: rgb(255 255 255 / .1); border: 1px solid rgb(255 255 255 / .25); animation: pop .5s ease-out; }
  .role-icon { font-size: 1.6em; }
  .instruction { font-weight: 600; font-size: calc(var(--min-box) * .5); }
  .news p { font-size: calc(var(--min-box) * .55); font-weight: 700; animation: pop .5s ease-out; }
  .small { font-size: .85em; }
  .side { display: flex; flex-direction: column; gap: 6px; min-height: 0; min-width: 0; }
  .menu-head { display: flex; align-items: center; gap: .8ch; }
  .menu-head h2 { margin: 0; }
  .note-list { margin: 4px 0; padding-left: 1.2em; }
  .annotate :global(.keyflow-textbox) { flex: 1 1 12rem; min-width: 0; }
  @media (max-width: 720px) {
    .body { grid-template-columns: 1fr; grid-template-rows: minmax(300px, 58%) minmax(0, 1fr); }
  }
  @keyframes pop { from { transform: scale(.7); opacity: 0; } }
</style>
