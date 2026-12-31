<script lang="ts">
  import { ExitButton, LineTextBox, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Avatar from './Avatar.svelte';
  import Timer from './Timer.svelte';
  import Overlay from './Overlay.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import RoleHelp from './RoleHelp.svelte';
  import WolfChat from './WolfChat.svelte';
  import { session } from '../game/session.svelte';
  import { MAX_NOTE, ROLES, type RoleId } from '../game/werewolf';
  import { noticeText, roleWithArticle } from '../game/notices';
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
  const t = $derived(localized({
    en: { night: '🌙 night {n}', dawn: '🌅 dawn', day: '☀️ day {n}', verdict: '⚖️ the verdict', hunter: '🏹 the hunter', villageWins: '🎉 the village wins', wolvesWin: '🐺 the werewolves win',
      act: '{verb} {name}', yourself: 'yourself', dying: 'you’re dying. tap a player to shoot them.', dead: 'you are dead. watch, and talk with the other dead.', waitingRole: 'waiting for your role…',
      wolfPicked: 'you picked {name}. you can change your pick until the night ends.', wolfPick: 'tap a player to pick your victim. werewolves can talk in the chat.',
      seerWolf: '{name} is a werewolf!', seerNot: '{name} is not a werewolf.', seerPick: 'tap a player to see whether they are a werewolf.',
      blessed: 'you bless {name}. you can change it until the night ends.', bless: 'tap a player to protect them tonight.', sleep: 'you sleep through the night.',
      voted: 'you vote for {name}. tap someone to change it.', vote: 'talk it over. tap a player to vote.', aims: '{name} takes aim…',
      saySomething: 'say something', talkDead: 'talk with the dead', whisper: 'whisper to wolves', asleep: 'everyone is asleep…', mentionHint: 'say something, @ to mention',
      options: '{name}: options', deadOptions: '{name}, dead: options', werewolf: 'werewolf', aWolf: 'a werewolf', notWolf: 'not a werewolf', vote1: '1 vote', votes: '{n} votes', picking: 'werewolves picking them',
      you: ' (you)', left: 'left', privateNote: 'your private note', moreNotes: '+{n} notes', leave: 'leave', endNight: 'end night now', endDay: 'end day now', backToLobby: 'back to lobby',
      yourRole: 'your role', youAre: 'you are {role}', fellows: 'fellow werewolves: {names}', is: 'is {role}', was: 'was {role}', out: 'out of the game.', mention: 'mention', takeBack: 'take back vote',
      voteFor: 'vote {name}', shoot: 'shoot {name}', privateLabel: 'private note', onlyYou: 'only you see this', publicLabel: 'public note', everyone: 'everyone sees it', done: 'done', leaveDead: 'leave the game? you will count as dead from now on.' },
    vi: { night: '🌙 đêm {n}', dawn: '🌅 bình minh', day: '☀️ ngày {n}', verdict: '⚖️ phán quyết', hunter: '🏹 thợ săn', villageWins: '🎉 dân làng thắng', wolvesWin: '🐺 ma sói thắng',
      act: '{verb} {name}', yourself: 'chính mình', dying: 'bạn sắp chết. chạm vào một người để bắn.', dead: 'bạn đã chết. hãy xem và trò chuyện với những người đã chết khác.', waitingRole: 'đang chờ vai của bạn…',
      wolfPicked: 'bạn đã chọn {name}. bạn có thể đổi đến khi hết đêm.', wolfPick: 'chạm vào một người để chọn nạn nhân. ma sói có thể trò chuyện trong khung chat.',
      seerWolf: '{name} là ma sói!', seerNot: '{name} không phải ma sói.', seerPick: 'chạm vào một người để xem họ có phải ma sói không.',
      blessed: 'bạn ban phước cho {name}. bạn có thể đổi đến khi hết đêm.', bless: 'chạm vào một người để bảo vệ họ đêm nay.', sleep: 'bạn ngủ suốt đêm.',
      voted: 'bạn bỏ phiếu cho {name}. chạm vào người khác để đổi.', vote: 'hãy bàn bạc. chạm vào một người để bỏ phiếu.', aims: '{name} đang nhắm bắn…',
      saySomething: 'nói gì đó', talkDead: 'trò chuyện với người chết', whisper: 'thì thầm với bầy sói', asleep: 'mọi người đang ngủ…', mentionHint: 'nói gì đó, @ để nhắc tên',
      options: '{name}: tùy chọn', deadOptions: '{name}, đã chết: tùy chọn', werewolf: 'ma sói', aWolf: 'là ma sói', notWolf: 'không phải ma sói', vote1: '1 phiếu', votes: '{n} phiếu', picking: 'bầy sói đang chọn người này',
      you: ' (bạn)', left: 'đã rời', privateNote: 'ghi chú riêng của bạn', moreNotes: '+{n} ghi chú', leave: 'rời đi', endNight: 'kết thúc đêm ngay', endDay: 'kết thúc ngày ngay', backToLobby: 'về phòng chờ',
      yourRole: 'vai của bạn', youAre: 'bạn là {role}', fellows: 'đồng bọn ma sói: {names}', is: 'là {role}', was: 'từng là {role}', out: 'đã bị loại.', mention: 'nhắc tên', takeBack: 'rút lại phiếu',
      voteFor: 'bỏ phiếu cho {name}', shoot: 'bắn {name}', privateLabel: 'ghi chú riêng', onlyYou: 'chỉ bạn thấy', publicLabel: 'ghi chú công khai', everyone: 'mọi người đều thấy', done: 'xong', leaveDead: 'rời ván chơi? từ giờ bạn sẽ bị tính là đã chết.' },
    zh: { night: '🌙 第 {n} 夜', dawn: '🌅 黎明', day: '☀️ 第 {n} 天', verdict: '⚖️ 裁决', hunter: '🏹 猎人', villageWins: '🎉 村民获胜', wolvesWin: '🐺 狼人获胜',
      act: '{verb}{name}', yourself: '自己', dying: '你快死了。点一名玩家开枪。', dead: '你已经死了。旁观，并和其他死者聊天。', waitingRole: '正在等待你的身份…',
      wolfPicked: '你选择了 {name}。夜晚结束前可以更改。', wolfPick: '点一名玩家选择受害者。狼人可以在聊天里交谈。',
      seerWolf: '{name} 是狼人！', seerNot: '{name} 不是狼人。', seerPick: '点一名玩家，查验对方是不是狼人。',
      blessed: '你祝福了 {name}。夜晚结束前可以更改。', bless: '点一名玩家，今晚保护对方。', sleep: '你整夜都在睡觉。',
      voted: '你投给了 {name}。点其他人可以改票。', vote: '讨论一下。点一名玩家投票。', aims: '{name} 正在瞄准…',
      saySomething: '说点什么', talkDead: '和死者聊天', whisper: '对狼人悄悄说', asleep: '大家都睡着了…', mentionHint: '说点什么，用 @ 提及',
      options: '{name}：选项', deadOptions: '{name}（已死亡）：选项', werewolf: '狼人', aWolf: '是狼人', notWolf: '不是狼人', vote1: '1 票', votes: '{n} 票', picking: '狼人正在选择此人',
      you: '（你）', left: '已离开', privateNote: '你的私人笔记', moreNotes: '还有 {n} 条笔记', leave: '离开', endNight: '立即结束夜晚', endDay: '立即结束白天', backToLobby: '返回房间',
      yourRole: '你的身份', youAre: '你是{role}', fellows: '狼人同伴：{names}', is: '是{role}', was: '曾是{role}', out: '已出局。', mention: '提及', takeBack: '收回投票',
      voteFor: '投给 {name}', shoot: '射击 {name}', privateLabel: '私人笔记', onlyYou: '只有你能看到', publicLabel: '公开笔记', everyone: '所有人都能看到', done: '完成', leaveDead: '离开游戏？从现在起你会被算作死亡。' },
    'zh-Hant': { night: '🌙 第 {n} 夜', dawn: '🌅 黎明', day: '☀️ 第 {n} 天', verdict: '⚖️ 裁決', hunter: '🏹 獵人', villageWins: '🎉 村民獲勝', wolvesWin: '🐺 狼人獲勝',
      act: '{verb}{name}', yourself: '自己', dying: '你快死了。點一名玩家開槍。', dead: '你已經死了。旁觀，並和其他死者聊天。', waitingRole: '正在等待你的身分…',
      wolfPicked: '你選擇了 {name}。夜晚結束前可以更改。', wolfPick: '點一名玩家選擇受害者。狼人可以在聊天裡交談。',
      seerWolf: '{name} 是狼人！', seerNot: '{name} 不是狼人。', seerPick: '點一名玩家，查驗對方是不是狼人。',
      blessed: '你祝福了 {name}。夜晚結束前可以更改。', bless: '點一名玩家，今晚保護對方。', sleep: '你整夜都在睡覺。',
      voted: '你投給了 {name}。點其他人可以改票。', vote: '討論一下。點一名玩家投票。', aims: '{name} 正在瞄準…',
      saySomething: '說點什麼', talkDead: '和死者聊天', whisper: '對狼人悄悄說', asleep: '大家都睡著了…', mentionHint: '說點什麼，用 @ 提及',
      options: '{name}：選項', deadOptions: '{name}（已死亡）：選項', werewolf: '狼人', aWolf: '是狼人', notWolf: '不是狼人', vote1: '1 票', votes: '{n} 票', picking: '狼人正在選擇此人',
      you: '（你）', left: '已離開', privateNote: '你的私人筆記', moreNotes: '還有 {n} 則筆記', leave: '離開', endNight: '立即結束夜晚', endDay: '立即結束白天', backToLobby: '返回房間',
      yourRole: '你的身分', youAre: '你是{role}', fellows: '狼人同伴：{names}', is: '是{role}', was: '曾是{role}', out: '已出局。', mention: '提及', takeBack: '收回投票',
      voteFor: '投給 {name}', shoot: '射擊 {name}', privateLabel: '私人筆記', onlyYou: '只有你能看到', publicLabel: '公開筆記', everyone: '所有人都能看到', done: '完成', leaveDead: '離開遊戲？從現在起你會被算作死亡。' }
  }));
  const roleName = (id: RoleId) => say(ROLES[id].label);
  let chat = $state<ReturnType<typeof WolfChat>>();

  const title = $derived.by(() => {
    switch (phase.name) {
      case 'night': return say(t.night, { n: phase.night });
      case 'dawn': return t.dawn;
      case 'day': return say(t.day, { n: phase.day });
      case 'verdict': return t.verdict;
      case 'hunt': return t.hunter;
      case 'wolfEnd': return phase.winner === 'village' ? t.villageWins : t.wolvesWin;
    }
  });

  /** What this player can do to `id` right now from the player menu. */
  function nightAction(id: string) {
    if (!night || !iLive || !self || !role?.verb || !session.alive(id)) return undefined;
    if (self.role === 'werewolf' && (self.allies.includes(id) || id === me)) return undefined;
    if (self.role === 'seer' && (id === me || !!myPick)) return undefined;
    if (self.role === 'priest' && self.lastBlessed === id) return undefined;
    return say(t.act, { verb: say(role.verb), name: id === me ? t.yourself : session.nameOf(id) });
  }
  const canVote = (id: string) => phase.name === 'day' && iLive && id !== me && session.alive(id);
  const canShoot = (id: string) => phase.name === 'hunt' && phase.hunter === me && id !== me && session.alive(id);

  const instruction = $derived.by(() => {
    if (over) return '';
    if (phase.name === 'hunt' && phase.hunter === me) return t.dying;
    if (!iLive) return t.dead;
    if (phase.name === 'night') {
      if (!self) return t.waitingRole;
      if (self.role === 'werewolf') return myPick ? say(t.wolfPicked, { name: session.nameOf(myPick) }) : t.wolfPick;
      if (self.role === 'seer') return myPick ? say(self.seen[myPick] ? t.seerWolf : t.seerNot, { name: session.nameOf(myPick) }) : t.seerPick;
      if (self.role === 'priest') return myPick ? say(t.blessed, { name: myPick === me ? t.yourself : session.nameOf(myPick) }) : t.bless;
      return t.sleep;
    }
    if (phase.name === 'day') return wolf.votes[me] ? say(t.voted, { name: session.nameOf(wolf.votes[me]) }) : t.vote;
    if (phase.name === 'hunt') return phase.hunter === me ? t.dying : say(t.aims, { name: session.nameOf(phase.hunter) });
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
  const chatPlaceholder = $derived(over ? t.saySomething : !iLive ? t.talkDead : night ? (isWolf ? t.whisper : t.asleep) : t.mentionHint);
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
    <Control class="seat-button" onclick={() => openMenu(item.id)} aria-label={say(item.dead ? t.deadOptions : t.options, { name: item.name })}>
      <span class="portrait">
        <Avatar id={item.id} name={item.name} src={session.avatars[item.id]} {size} />
        {#if revealed}<span class="badge role" title={roleName(revealed)}>{ROLES[revealed].icon}</span>
        {:else if ally}<span class="badge role" title={t.werewolf}>🐺</span>{/if}
        {#if seen !== undefined}<span class="badge seen" title={seen ? t.aWolf : t.notWolf}>{seen ? '🐺' : '✓'}</span>{/if}
        {#if votes}<span class="badge votes" title={votes === 1 ? t.vote1 : say(t.votes, { n: votes })}>{votes}</span>{/if}
        {#if wolfPickers}<span class="badge votes wolfish" title={t.picking}>🐺{wolfPickers > 1 ? wolfPickers : ''}</span>{/if}
      </span>
    </Control>
    <span class="name">{item.name}{item.id === me ? t.you : ''}</span>
    {#if !item.here}<span class="sub muted">{t.left}</span>
    {:else if voted}<span class="sub">🗳 {session.nameOf(voted)}</span>{/if}
    {#if session.wolfNotes[item.id]}<span class="sub note private" title={t.privateNote}>📝 {session.wolfNotes[item.id]}</span>{/if}
    {#each notes.slice(0, 2) as [author, text] (author)}<span class="sub note" title={`${session.nameOf(author)}: ${text}`}><strong>{session.nameOf(author)}:</strong> {text}</span>{/each}
    {#if notes.length > 2}<span class="sub muted">{say(t.moreNotes, { n: notes.length - 2 })}</span>{/if}
  </div>
{/snippet}

<div class="wolf-game" class:night>
  <div class="toolbar">
    <Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>
    {#if deadline}<Timer {deadline} />{/if}
    <h1>{title}</h1>
    <span class="spacer"></span>
    {#if session.isHost && (phase.name === 'day' || phase.name === 'night')}<Control onclick={() => session.endWolfPhase()}>{phase.name === 'day' ? t.endDay : t.endNight}</Control>{/if}
    {#if session.isHost && over}<Control onclick={() => session.backToLobby()}>{t.backToLobby}</Control>{/if}
  </div>
  <div class="body">
    <div class="stage">
      <div class="circle" style:--count={seats.length}>
        {#each seats as item, index (item.id)}{@render seat(item, index)}{/each}
        <div class="center">
          {#if night && iLive && role && self}
            <div class="role-card" aria-label={t.yourRole}>
              <span class="role-icon" aria-hidden="true">{role.icon}</span>
              <span>{say(t.youAre, { role: roleWithArticle(self.role) })}</span>
              <RoleHelp role={self.role} />
            </div>
            {#if isWolf && self.allies.length}<p class="muted small">{say(t.fellows, { names: self.allies.map((id) => session.nameOf(id)).join(say({ en: ', ', zh: '、' })) })}</p>{/if}
          {/if}
          {#if instruction}<p class="instruction" aria-live="polite">{instruction}</p>{/if}
          {#if phase.name !== 'night' && wolf.news.length}
            <div class="news" aria-live="polite">{#each wolf.news as line, i (i)}<p>{noticeText(line)}</p>{/each}</div>
          {/if}
        </div>
      </div>
    </div>
    <div class="side">
      <WolfChat bind:this={chat} disabled={chatDisabled} placeholder={chatPlaceholder} />
    </div>
  </div>
</div>

<Overlay bind:open={menuOpen} label={say(t.options, { name: session.nameOf(menuFor) })}>
  {@const target = menuFor}
  {@const revealed = wolf.revealed[target]}
  {@const action = nightAction(target)}
  <div class="menu-head">
    <Avatar id={target} name={session.nameOf(target)} src={session.avatars[target]} size={1.2} />
    <h2>{session.nameOf(target)}{target === me ? t.you : ''}</h2>
  </div>
  {#if revealed}<p class="row">{say(session.alive(target) ? t.is : t.was, { role: roleWithArticle(revealed) })} <strong aria-hidden="true">{ROLES[revealed].icon}</strong><RoleHelp role={revealed} /></p>
  {:else if wolf.dead.includes(target) || !session.player(target)}<p class="muted">{t.out}</p>{/if}
  {#if Object.keys(wolf.notes[target] ?? {}).length}
    <ul class="note-list">{#each Object.entries(wolf.notes[target] ?? {}) as [author, text] (author)}<li><strong>{session.nameOf(author)}:</strong> {text}</li>{/each}</ul>
  {/if}
  <div class="row">
    {#if target !== me}<Control onclick={() => act(() => chat?.mention(session.nameOf(target)))}>{t.mention}</Control>{/if}
    {#if canVote(target)}
      {#if wolf.votes[me] === target}<Control onclick={() => act(() => session.dayVote(''))}>{t.takeBack}</Control>
      {:else}<Control onclick={() => act(() => session.dayVote(target))}>{say(t.voteFor, { name: session.nameOf(target) })}</Control>{/if}
    {/if}
    {#if action}<Control onclick={() => act(() => session.wolfAct(target))}>{action}</Control>{/if}
    {#if canShoot(target)}<Control onclick={() => act(() => session.shoot(target))}>{say(t.shoot, { name: session.nameOf(target) })}</Control>{/if}
  </div>
  <div class="row annotate">
    <span class="stream-label">{t.privateLabel}</span>
    <LineTextBox bind:value={privateText} label={t.privateLabel} placeholder={t.onlyYou} maxlength={MAX_NOTE} onexit={savePrivate} />
  </div>
  <div class="row annotate">
    <span class="stream-label">{t.publicLabel}</span>
    <LineTextBox bind:value={publicText} label={t.publicLabel} placeholder={t.everyone} maxlength={MAX_NOTE} onexit={savePublic} />
  </div>
  <div class="row"><ExitButton label={t.done} on_close={() => { savePrivate(); savePublic(); menuOpen = false; }} /></div>
</Overlay>

<ConfirmLeave bind:open={leaving} message={t.leaveDead} onconfirm={() => session.leave()} />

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
