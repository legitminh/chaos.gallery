/**
 * A lobby and its game. The host is authoritative: peers send requests (submit, vote) and the host
 * broadcasts the shared state. Every peer keeps a full replica, so when the host leaves the next
 * player to have joined takes over without losing the game.
 */
import { SignalClient, REPLACED, type ServerMessage, type SignalData } from '../net/signal';
import { clearSeat, saveSeat, takeSeat, type Seat } from '../net/seat';
import { Peer } from '../net/peer';
import { profile, displayName } from '../profile.svelte';
import { roundKind, roundSeconds, seatFor, streamFor, teamsOf, totalRounds } from './rules';
import { pickQuestions } from './questions';
import { DEFAULT_SETTINGS, PRESETS, entryKey, parseKey, type ChatLine, type Drawing, type Entry, type NoteEvent, type HostMessage, type PeerMessage, type Settings, type Shared, type VoteCategory, type Winner, type Phase, type WolfSelf } from './types';
import { HUNT_MS, MAX_NOTE, NEWS_MS, ROLES, deal, isRole, plurality, winnerOf, type RoleId } from './werewolf';
import { someoneWhoLeft, type Notice } from './notices';
import type { Text } from '@legitminh/keyflow';
import { MAX_IMAGE } from './images';
import { chars, distance } from './words';
import { answerKey, isTurnGame, pickAnswers } from './lists';

const SETTINGS_KEY = 'chaos-gallery:host-settings';
/** Late submissions (auto-submitted at the deadline) get this long to arrive. */
const ROUND_GRACE = 4000;
const VOTE_GRACE = 1500;
const CONNECT_TIMEOUT = 20_000;
/** How long to keep trying to reach matchmaking after a drop. It holds the seat for 15 seconds (worker/src/index.ts). */
const RECONNECT_MS = 15_000;
const RECONNECT_EVERY = 1000;
/** Guess the word: how long the answer stays on screen between turns. */
const TURN_END_MS = 5000;
const MAX_FRAME = 2_000_000;
const MAX_CHAT = 200;
/** Guess the song: notes kept for a turn's replay. */
const MAX_NOTES = 6000;
/** How long a game type suggestion stays on the host's top bar. */
const SUGGESTION_MS = 8000;
const MAX_TILES = 8_000_000;
/** Untimed rounds the host ends get this long for everyone to send what they have. */
const END_ROUND_MS = 2500;
/** Werewolf: the phases of a running game. */
const WOLF_PHASES = new Set<Phase['name']>(['night', 'dawn', 'day', 'verdict', 'hunt', 'wolfEnd']);
export const isWolfPhase = (phase: Phase) => WOLF_PHASES.has(phase.name);

const ERRORS: Record<string, Text> = {
  'no-lobby': { en: 'no open lobby right now. host one?', vi: 'hiện không có phòng nào đang mở. bạn mở một phòng nhé?', zh: '现在没有开放的房间。要不要开一个？', 'zh-Hant': '現在沒有開放的房間。要不要開一個？' },
  'not-found': { en: 'no lobby with that code.', vi: 'không có phòng nào với mã đó.', zh: '没有这个代码的房间。', 'zh-Hant': '沒有這個代碼的房間。' },
  'in-game': { en: 'that lobby is in a game. try again when it ends.', vi: 'phòng đó đang chơi. hãy thử lại khi ván kết thúc.', zh: '那个房间正在游戏中，结束后再试。', 'zh-Hant': '那個房間正在遊戲中，結束後再試。' },
  full: { en: 'that lobby is full.', vi: 'phòng đó đã đầy.', zh: '那个房间已满。', 'zh-Hant': '那個房間已滿。' },
  replaced: { en: 'this lobby was opened in another tab.', vi: 'phòng này đã được mở ở một thẻ khác.', zh: '这个房间已在另一个标签页中打开。', 'zh-Hant': '這個房間已在另一個分頁中開啟。' },
  lost: { en: 'lost the connection to the matchmaking server.', vi: 'mất kết nối với máy chủ ghép phòng.', zh: '与匹配服务器的连接已断开。', 'zh-Hant': '與配對伺服器的連線已中斷。' },
  unreachable: { en: 'could not connect to the host. a strict network (school, work, mobile) may block direct connections.', vi: 'không kết nối được với chủ phòng. mạng bị kiểm soát chặt (trường học, công ty, di động) có thể chặn kết nối trực tiếp.', zh: '无法连接到房主。严格的网络（学校、公司、移动网络）可能会阻止直接连接。', 'zh-Hant': '無法連線到房主。嚴格的網路（學校、公司、行動網路）可能會阻擋直接連線。' },
  unknown: { en: 'something went wrong.', vi: 'đã xảy ra lỗi.', zh: '出了点问题。', 'zh-Hant': '出了點問題。' }
};

function savedSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}

export class Session {
  status = $state<'idle' | 'connecting' | 'joined'>('idle');
  /** Why the lobby closed or could not open, read in the player's language. */
  error = $state<Text | string>('');
  selfId = $state('');
  shared = $state<Shared | null>(null);
  streams = $state.raw<(Entry | null)[][]>([]);
  avatars = $state<Record<string, string>>({});
  /** True once this player can talk to the host (always true for the host). */
  linked = $state(false);
  /** The matchmaking connection dropped and is being restored; the game itself may go on meanwhile. */
  reconnecting = $state(false);
  /** Guess the word: chat lines this player can see, the artist's live canvas, the finished drawings. */
  chat = $state.raw<ChatLine[]>([]);
  frame = $state<{ turn: number; image: string }>();
  gallery = $state.raw<Drawing[]>([]);
  /** Sent to the artist alone: the words to pick from, then the chosen word. */
  choices = $state<{ turn: number; words: string[] }>();
  word = $state<{ turn: number; word: string }>();
  /** Host only: game types players suggested in the lobby, newest last; each fades after a while. */
  suggestions = $state.raw<{ id: number; from: string; name: string; preset: string }[]>([]);
  private suggestionSeq = 0;
  /** Host only: the current turn's secret, and words already played this game. */
  private secret?: { turn: number; words: string[]; word: string; reveal: number[]; notes: NoteEvent[] };
  private usedWords = new Set<string>();
  /** Werewolf: this player's role and what it knows; private notes this player keeps on others (target → text). */
  wolfSelf = $state<WolfSelf>();
  wolfNotes = $state<Record<string, string>>({});
  /** Host only: every role, tonight's picks, each priest's last blessing and each seer's looks. */
  private wolfSecret?: { roles: Record<string, RoleId>; picks: Record<string, string>; lastBlessed: Record<string, string>; seen: Record<string, Record<string, boolean>>; night: number };
  private chatSeq = 0;
  private hintTimer?: ReturnType<typeof setTimeout>;
  /** Host clock minus ours, so deadlines read the same everywhere. */
  private clockOffset = 0;
  private signal?: SignalClient;
  private currentSeat?: Seat;
  /** Counts connections to a host, so one that a newer attempt overtook is dropped. */
  private attempt = 0;
  private peers = new Map<string, Peer>();
  private code = '';
  private timer?: ReturnType<typeof setTimeout>;
  private connectTimer?: ReturnType<typeof setTimeout>;

  get isHost() { return !!this.shared && this.shared.hostId === this.selfId; }
  get phase() { return this.shared?.phase ?? { name: 'lobby' as const }; }
  /** A host-clock time on our clock. */
  local(time: number) { return time - this.clockOffset; }
  player(id: string) { return this.shared?.players.find((player) => player.id === id); }
  /** Sequential games: the seat (player or team) of a player. */
  seat(id = this.selfId) { return this.shared?.seats?.findIndex((team) => team.includes(id)) ?? -1; }
  /** Teammates of a player (themself included). */
  team(id = this.selfId) { const seat = this.seat(id); return seat >= 0 ? this.shared!.seats![seat] : [id]; }
  /** Tag team: a teammate's changed tiles, for the canvas that is open. */
  ontiles?: (from: string, round: number, data: string) => void;
  /** Guess the song: a note the artist played, for listeners. */
  onnote?: (turn: number, note: NoteEvent) => void;

  // ------------------------------------------------------------------ lobby entry
  async host() { await this.open({ t: 'host', isPublic: !savedSettings().privateLobby }); }
  async joinRandom() { await this.open({ t: 'join', random: true }); }
  async joinCode(code: string) { await this.open({ t: 'join', code: code.trim() }); }

  private async open(request: { t: 'host'; isPublic?: boolean } | { t: 'join'; code?: string; random?: boolean }) {
    this.reset(); this.status = 'connecting';
    const signal = this.signal = this.client();
    try { await signal.connect(); }
    catch (cause) { if (this.signal === signal) this.fail((cause as Error).message); return; }
    if (this.signal !== signal) return;
    this.selfId = signal.id;
    signal.send(request);
  }

  private client() {
    const signal = new SignalClient();
    signal.onmessage = (message) => { if (this.signal === signal) this.onServer(message); };
    signal.onclose = (code) => {
      if (this.signal !== signal) return;
      if (code === REPLACED) { this.currentSeat = undefined; this.fail(ERRORS.replaced); }
      else if (this.status === 'joined' && this.currentSeat) void this.reconnect(signal, this.currentSeat);
      else this.fail(ERRORS.lost);
    };
    return signal;
  }

  /**
   * After the page was closed or reloaded: take the seat back, if matchmaking still holds it (and it is in
   * lobby `code`, when given). Resolves to whether this player is back in, or has started something else.
   */
  async resume(code?: string): Promise<boolean> {
    const seat = await takeSeat();
    if (this.status !== 'idle') return true;
    if (!seat) return false;
    if (code && seat.code !== code) { clearSeat(seat.id); return false; }
    this.reset(); this.status = 'connecting';
    const signal = this.signal = this.client();
    let resumed = false;
    try { resumed = await signal.connect(seat); } catch { /* unreachable: stay out */ }
    if (this.signal !== signal) return true;
    if (!resumed) { clearSeat(seat.id); this.leave(); return false; }
    this.selfId = signal.id;
    return true;
  }

  /** The matchmaking connection dropped while this page stayed open: restore it without leaving the lobby. */
  private async reconnect(old: SignalClient, seat: Seat) {
    this.reconnecting = true;
    const until = Date.now() + RECONNECT_MS;
    while (this.signal === old) {
      const next = this.client();
      let resumed: boolean;
      try { resumed = await next.connect(seat, true); }
      catch {
        if (this.signal !== old) return;
        if (Date.now() > until) { this.fail(ERRORS.lost); return; }
        await new Promise((resolve) => setTimeout(resolve, RECONNECT_EVERY));
        continue;
      }
      if (this.signal !== old) { next.close(); return; }
      // Away for too long: the seat is gone, but the lobby may still take us as a new player.
      if (!resumed) { next.close(); void this.joinCode(seat.code); return; }
      this.signal = next; this.reconnecting = false;
    }
  }

  leave() {
    this.reset();
    this.status = 'idle';
  }

  private fail(message: Text | string) { this.reset(); this.status = 'idle'; this.error = message; }

  private reset() {
    clearTimeout(this.timer); clearTimeout(this.connectTimer); clearTimeout(this.hintTimer);
    if (this.currentSeat) clearSeat(this.currentSeat.id);
    this.currentSeat = undefined; this.reconnecting = false; this.attempt++;
    for (const peer of this.peers.values()) { peer.onclose = () => {}; peer.close(); }
    this.peers.clear();
    const signal = this.signal; this.signal = undefined; signal?.close();
    this.shared = null; this.streams = []; this.avatars = {}; this.linked = false; this.error = ''; this.clockOffset = 0;
    this.chat = []; this.frame = undefined; this.gallery = []; this.choices = undefined; this.word = undefined; this.secret = undefined;
    this.wolfSelf = undefined; this.wolfNotes = {}; this.wolfSecret = undefined;
  }

  // ------------------------------------------------------------------ server messages
  private onServer(message: ServerMessage) {
    switch (message.t) {
      case 'error': this.fail(ERRORS[message.code] ?? ERRORS.unknown); break;
      case 'joined':
        this.status = 'joined';
        this.code = message.code;
        if (this.signal?.key) { this.currentSeat = { code: message.code, id: message.id, key: this.signal.key }; saveSeat(this.currentSeat); }
        if (this.shared) this.rejoined(this.shared, message.host, message.members);
        else if (message.host === this.selfId) this.openLobby();
        else this.connectToHost(message.host);
        break;
      case 'signal': this.onSignal(message.from, message.data); break;
      case 'peer-join': break;
      case 'peer-leave': this.onPeerLeave(message.id, message.host); break;
      case 'peer-away': this.onPeerAway(message.id, message.host); break;
      case 'peer-back':
        if (this.isHost) { this.setAway(message.id, false); this.publish(); }
        else if (message.id === message.host && (message.fresh || !this.peers.get(message.host)?.open)) this.connectToHost(message.host);
        break;
    }
  }

  /** Host a lobby from scratch: a new one, or one whose state went away with its last host's page. */
  private openLobby() {
    this.shared = { code: this.code, hostId: this.selfId, players: [{ id: this.selfId, name: displayName(profile.name) }], settings: savedSettings(),
      phase: { name: 'lobby' }, order: [], submitted: {}, votes: {}, tallies: {} };
    if (profile.avatar) this.avatars = { [this.selfId]: profile.avatar };
    this.linked = true;
    clearTimeout(this.connectTimer);
    this.syncLobby(true);
  }

  /** Back after a drop, with the game still on this page. */
  private rejoined(shared: Shared, host: string, members: string[]) {
    const hosting = shared.hostId === this.selfId;
    if (host === this.selfId) {
      // Whoever left for good meanwhile is gone from the lobby.
      shared.players = shared.players.filter((player) => members.includes(player.id));
      if (hosting) { this.publish(); this.checkProgress(); } else { shared.hostId = host; this.becomeHost(); }
      return;
    }
    if (hosting) { clearTimeout(this.timer); clearTimeout(this.hintTimer); }
    const changed = shared.hostId !== host;
    shared.hostId = host;
    if (changed || !this.peers.get(host)?.open) this.connectToHost(host);
  }

  private setAway(id: string, away: boolean) { const player = this.player(id); if (player) player.away = away || undefined; }

  private onPeerAway(id: string, host: string) {
    const shared = this.shared;
    if (!shared) { if (host !== id && (host === this.selfId || !this.peers.has(host))) this.followHost(host); return; }
    this.setAway(id, true);
    if (shared.hostId !== host) this.followHost(host);
    else if (this.isHost) this.publish();
  }

  /** Matchmaking named another host: take over, or connect to them. */
  private followHost(host: string) {
    const shared = this.shared;
    if (shared) shared.hostId = host;
    if (host !== this.selfId) this.connectToHost(host);
    else if (shared) this.becomeHost();
    else this.openLobby();
  }

  private onSignal(from: string, data: SignalData) {
    let peer = this.peers.get(from);
    // The player starts a new connection: the one we have belongs to a page or network that is gone.
    if ('reset' in data) { if (this.isHost && peer) { peer.onclose = () => {}; peer.close(); this.peers.delete(from); } return; }
    if (!peer && this.isHost) {
      // A player joining (or reconnecting after a host change) opens the channel; the host answers.
      void Peer.create(from, true, (out) => this.signal?.send({ t: 'signal', to: from, data: out }), false).then((created) => {
        if (this.peers.has(from)) { created.close(); void this.peers.get(from)!.handle(data); return; }
        this.peers.set(from, created);
        created.onmessage = (raw) => this.onPeer(from, raw as PeerMessage);
        created.onclose = () => { if (this.peers.get(from) === created) this.peers.delete(from); };
        void created.handle(data);
      });
      return;
    }
    void peer?.handle(data);
  }

  private connectToHost(hostId: string) {
    this.linked = false;
    const attempt = ++this.attempt;
    for (const peer of this.peers.values()) { peer.onclose = () => {}; peer.close(); }
    this.peers.clear();
    clearTimeout(this.connectTimer);
    this.signal?.send({ t: 'signal', to: hostId, data: { reset: true } });
    this.connectTimer = setTimeout(() => { if (!this.linked) this.fail(ERRORS.unreachable); }, CONNECT_TIMEOUT);
    void Peer.create(hostId, false, (out) => this.signal?.send({ t: 'signal', to: hostId, data: out }), true).then((peer) => {
      if (!this.signal || attempt !== this.attempt) { peer.close(); return; }
      this.peers.set(hostId, peer);
      peer.onopen = () => {
        clearTimeout(this.connectTimer); this.linked = true;
        const self = this.wolfSelf, wolf = self && this.shared?.settings.type === 'werewolf' ? { role: self.role, pick: self.pick, night: self.night, lastBlessed: self.lastBlessed } : undefined;
        peer.send({ t: 'hello', name: displayName(profile.name), avatar: profile.avatar, wolf } satisfies PeerMessage);
      };
      peer.onmessage = (raw) => this.onHost(raw as HostMessage);
      peer.onclose = () => { if (this.peers.get(hostId) === peer) { this.peers.delete(hostId); this.linked = false; } };
    });
  }

  private onPeerLeave(id: string, host: string) {
    const peer = this.peers.get(id);
    if (peer) { peer.onclose = () => {}; peer.close(); this.peers.delete(id); }
    const shared = this.shared;
    // Still connecting: only a change of host matters.
    if (!shared) { if (host === this.selfId || !this.peers.has(host)) this.followHost(host); return; }
    shared.players = shared.players.filter((player) => player.id !== id);
    if (shared.hostId !== host) { this.followHost(host); return; }
    if (this.isHost) { this.publish(); this.checkProgress(); }
  }

  /** Take over a running lobby from our replica. */
  private becomeHost() {
    const shared = this.shared!;
    const phase = shared.phase;
    if ('deadline' in phase && phase.deadline) phase.deadline = this.local(phase.deadline);
    if ('start' in phase) phase.start = this.local(phase.start);
    this.clockOffset = 0; this.linked = true;
    clearTimeout(this.connectTimer);
    this.syncLobby(phase.name === 'lobby');
    // The old host kept the word secret; we may not know it, so a turn in progress ends here.
    if (phase.name === 'choose' || phase.name === 'draw') {
      const known = this.word?.turn === phase.turn ? this.word.word : '';
      this.endTurn(known);
      return;
    }
    // Werewolf: the old host kept the roles; start from what we know, and each player tells us theirs as they reconnect.
    if (isWolfPhase(phase) && shared.wolf) {
      const self = this.wolfSelf, night = phase.name === 'night' ? phase.night : 0;
      this.wolfSecret = { roles: { ...shared.wolf.revealed }, picks: {}, lastBlessed: {}, seen: {}, night };
      if (self) this.claimRole(this.selfId, { role: self.role, pick: self.pick, night: self.night, lastBlessed: self.lastBlessed });
    }
    this.publish(); this.schedule(); this.checkProgress();
  }

  // ------------------------------------------------------------------ host → peers
  private onHost(message: HostMessage) {
    switch (message.t) {
      case 'state': {
        this.clockOffset = message.now - Date.now();
        this.shared = message.state;
        break;
      }
      case 'entry': this.storeEntry(message.stream, message.round, message.entry); break;
      case 'streams': this.streams = message.streams; break;
      case 'avatars': this.avatars = { ...this.avatars, ...message.avatars }; break;
      case 'kick': this.fail(message.reason); break;
      case 'choices': this.choices = { turn: message.turn, words: message.words.map(String) }; break;
      case 'word': this.word = { turn: message.turn, word: String(message.word) }; break;
      case 'frame': this.frame = { turn: message.turn, image: message.image }; break;
      case 'tiles': this.ontiles?.(message.from, message.round, message.data); break;
      case 'note': this.onnote?.(message.turn, message.note); break;
      case 'chat': this.chat = [...this.chat, message.line].slice(-MAX_CHAT); break;
      case 'role': {
        if (!isRole(message.role)) break;
        const old = this.wolfSelf?.role === message.role ? this.wolfSelf : undefined;
        this.wolfSelf = { role: message.role, allies: (message.allies ?? []).map(String), pick: old?.pick, night: old?.night, wolfPicks: old?.wolfPicks ?? {}, seen: old?.seen ?? {}, lastBlessed: message.lastBlessed };
        break;
      }
      case 'wolfPicks': if (this.wolfSelf) { this.wolfSelf.wolfPicks = { ...message.picks }; this.wolfSelf.night = message.night; } break;
      case 'picked': if (this.wolfSelf) { this.wolfSelf.pick = String(message.target); this.wolfSelf.night = message.night; } break;
      case 'seen': if (this.wolfSelf) this.wolfSelf.seen = { ...this.wolfSelf.seen, [String(message.target)]: !!message.wolf }; break;
      case 'gallery':
        if (message.reset) { this.gallery = []; this.chat = []; }
        this.gallery = [...this.gallery, ...message.drawings].sort((a, b) => a.turn - b.turn);
        break;
    }
  }

  /** Host: a message for one player (ourselves included). */
  private sendTo(id: string, message: HostMessage) {
    if (id === this.selfId) this.onHost(message);
    else this.peers.get(id)?.send(message);
  }

  /** Host: what a player who came back mid-turn needs and the shared state leaves out. */
  private sendTurn(id: string) {
    const phase = this.shared!.phase, secret = this.secret;
    if ((phase.name !== 'choose' && phase.name !== 'draw') || secret?.turn !== phase.turn) return;
    if (phase.artist === id) this.sendTo(id, phase.name === 'choose' ? { t: 'choices', turn: phase.turn, words: secret.words } : { t: 'word', turn: phase.turn, word: secret.word });
    else if (this.frame?.turn === phase.turn) this.sendTo(id, { t: 'frame', turn: phase.turn, image: this.frame.image });
  }

  private storeEntry(stream: number, round: number, entry: Entry) {
    const streams = this.streams.map((list) => [...list]);
    while (streams.length <= stream) streams.push([]);
    streams[stream][round] = entry;
    this.streams = streams;
  }

  private broadcast(message: HostMessage, except?: string) {
    for (const [id, peer] of this.peers) if (id !== except) peer.send(message);
  }
  private publish() {
    if (!this.isHost || !this.shared) return;
    this.broadcast({ t: 'state', state: $state.snapshot(this.shared) as Shared, now: Date.now() });
  }

  // ------------------------------------------------------------------ peers → host
  private send(message: PeerMessage) {
    if (this.isHost) this.onPeer(this.selfId, message);
    else this.peers.get(this.shared?.hostId ?? '')?.send(message);
  }

  private onPeer(from: string, message: PeerMessage) {
    const shared = this.shared;
    if (!shared || !this.isHost) return;
    switch (message.t) {
      case 'hello':
      case 'profile': {
        const name = displayName(String(message.name ?? ''));
        const existing = shared.players.find((player) => player.id === from);
        if (existing) { existing.name = name; existing.away = undefined; } else shared.players.push({ id: from, name });
        if (typeof message.avatar === 'string' && message.avatar.length < 200_000) {
          this.avatars = { ...this.avatars, [from]: message.avatar };
          this.broadcast({ t: 'avatars', avatars: { [from]: message.avatar } }, message.t === 'hello' ? from : undefined);
        }
        if (message.t === 'hello' && from !== this.selfId) {
          const peer = this.peers.get(from);
          peer?.send({ t: 'avatars', avatars: $state.snapshot(this.avatars) });
          if (this.streams.length) peer?.send({ t: 'streams', streams: this.streams });
          if (this.gallery.length) peer?.send({ t: 'gallery', drawings: this.gallery, reset: true });
          this.sendTurn(from);
        }
        if (message.t === 'hello' && this.wolfSecret) this.claimRole(from, message.wolf);
        this.publish();
        break;
      }
      case 'submit': {
        const phase = shared.phase;
        if (phase.name !== 'round' || message.round !== phase.round) return;
        const seat = this.seat(from), seats = shared.seats ?? [];
        if (seat < 0) return;
        const stream = streamFor(seat, phase.round, seats.length, shared.settings, phase.total);
        const entry: Entry = { kind: phase.kind, author: from, authorName: this.seatName(seat, from) };
        if (seats[seat].length > 1) entry.team = [...seats[seat]];
        if (phase.round === 0 && shared.questions?.[stream]) entry.question = shared.questions[stream];
        if (phase.kind === 'text') entry.text = String(message.entry.text ?? '').slice(0, 200);
        else if (typeof message.entry.image === 'string' && message.entry.image.startsWith('data:image/') && message.entry.image.length < MAX_IMAGE) entry.image = message.entry.image;
        if (!entry.text && !entry.image) entry.skipped = true;
        this.storeEntry(stream, phase.round, entry);
        this.broadcast({ t: 'entry', stream, round: phase.round, entry });
        // A teammate's submission counts for the whole team (the latest one is kept).
        for (const id of seats[seat]) shared.submitted[id] = phase.round;
        this.publish(); this.checkProgress();
        break;
      }
      case 'vote': {
        const phase = shared.phase;
        if (phase.name !== 'vote' || phase.category !== message.category) return;
        const entry = this.entry(message.key);
        if (!entry || entry.skipped || entry.author === from || entry.team?.includes(from) || entry.kind !== (phase.category === 'art' ? 'sketch' : 'text')) return;
        shared.votes[from] = message.key;
        this.publish(); this.checkProgress();
        break;
      }
      case 'choose': {
        const phase = shared.phase, secret = this.secret;
        if (phase.name !== 'choose' || phase.artist !== from || phase.turn !== message.turn || !secret) return;
        const word = secret.words[Math.floor(Number(message.index))];
        if (word) this.beginDraw(word);
        break;
      }
      case 'tiles': {
        const phase = shared.phase;
        if (phase.name !== 'round' || phase.round !== message.round || typeof message.data !== 'string' || message.data.length > MAX_TILES) return;
        for (const id of this.team(from)) if (id !== from) this.sendTo(id, { t: 'tiles', round: message.round, from, data: message.data });
        break;
      }
      case 'guess': this.onGuess(from, String(message.text ?? '')); break;
      case 'say': this.onSay(from, String(message.text ?? '')); break;
      case 'act': this.onAct(from, Number(message.night), String(message.target ?? '')); break;
      case 'dayVote': {
        const phase = shared.phase, wolf = shared.wolf, target = String(message.target ?? '');
        if (phase.name !== 'day' || phase.day !== message.day || !wolf || !this.alive(from)) return;
        if (!target) delete wolf.votes[from];
        else if (target !== from && this.alive(target)) wolf.votes[from] = target;
        else return;
        this.publish();
        break;
      }
      case 'shoot': {
        const phase = shared.phase, target = String(message.target ?? '');
        if (phase.name !== 'hunt' || phase.hunter !== from || target === from || !this.alive(target)) return;
        const role = this.kill(target);
        shared.wolf!.news = [...shared.wolf!.news, { id: 'hunterShot', name: this.player(target)?.name, role }];
        this.say(shared.wolf!.news.at(-1)!);
        // A hunter shot by a hunter shoots too.
        if (role === 'hunter' && this.player(target)) this.startHunt(target, phase.next, phase.round);
        else this.afterHunt(phase.next, phase.round);
        break;
      }
      case 'annotate': {
        const wolf = shared.wolf, target = String(message.target ?? ''), text = String(message.text ?? '').trim().slice(0, MAX_NOTE);
        if (!wolf || !shared.order.includes(from) || !shared.order.includes(target)) return;
        const notes = wolf.notes[target] ??= {};
        if (text) notes[from] = text; else delete notes[from];
        this.publish();
        break;
      }
      case 'note': {
        const phase = shared.phase, secret = this.secret, raw = message.note;
        if (phase.name !== 'draw' || phase.artist !== from || phase.turn !== message.turn || !secret || !raw) return;
        const midi = Math.round(Number(raw.midi)), at = Number(raw.at), id = Math.floor(Number(raw.id));
        if (!(midi >= 0 && midi <= 127) || !Number.isFinite(at) || !Number.isFinite(id)) return;
        const note: NoteEvent = { id, midi, on: !!raw.on, at };
        if (typeof raw.instrument === 'string' && raw.instrument.length < 40) note.instrument = raw.instrument;
        if (secret.notes.length < MAX_NOTES) secret.notes.push(note);
        this.broadcast({ t: 'note', turn: phase.turn, note }, from);
        if (from !== this.selfId) this.onnote?.(phase.turn, note);
        break;
      }
      case 'suggest': {
        const preset = PRESETS.find((item) => item.id === message.preset);
        if (!preset || from === shared.hostId || shared.phase.name !== 'lobby') return;
        // One suggestion per player on screen: a new one replaces theirs.
        const id = ++this.suggestionSeq, name = this.player(from)?.name ?? '';
        this.suggestions = [...this.suggestions.filter((item) => item.from !== from), { id, from, name, preset: preset.id }].slice(-4);
        setTimeout(() => { this.suggestions = this.suggestions.filter((item) => item.id !== id); }, SUGGESTION_MS);
        break;
      }
      case 'frame': {
        const phase = shared.phase;
        if (phase.name !== 'draw' || phase.artist !== from || phase.turn !== message.turn) return;
        if (typeof message.image !== 'string' || !message.image.startsWith('data:image/') || message.image.length > MAX_FRAME) return;
        this.frame = { turn: phase.turn, image: message.image };
        this.broadcast({ t: 'frame', turn: phase.turn, image: message.image }, from);
        break;
      }
      case 'drawing': {
        const phase = shared.phase, secret = this.secret;
        if (!secret || secret.turn !== message.turn || (phase.name !== 'draw' && phase.name !== 'turnEnd') || phase.artist !== from) return;
        if (this.gallery.some((drawing) => drawing.turn === message.turn)) return;
        const image = typeof message.image === 'string' && message.image.startsWith('data:image/') && message.image.length < MAX_IMAGE ? message.image : undefined;
        const drawing: Drawing = { turn: message.turn, word: secret.word, author: from, authorName: this.player(from)?.name ?? 'anonymous', image };
        this.gallery = [...this.gallery, drawing];
        this.broadcast({ t: 'gallery', drawings: [drawing] });
        break;
      }
    }
  }

  entry(key: string) { const [stream, round] = parseKey(key); return this.streams[stream]?.[round] ?? undefined; }

  // ------------------------------------------------------------------ player actions
  updateProfile() { if (this.status === 'joined') this.send({ t: 'profile', name: displayName(profile.name), avatar: profile.avatar }); }
  submit(round: number, entry: Pick<Entry, 'text' | 'image'>) { this.send({ t: 'submit', round, entry: entry as Entry }); }
  vote(category: VoteCategory, key: string) { this.send({ t: 'vote', category, key }); }
  chooseWord(turn: number, index: number) { this.send({ t: 'choose', turn, index }); }
  guess(text: string) { const value = text.trim().slice(0, 100); if (value) this.send({ t: 'guess', text: value }); }
  sendFrame(turn: number, image: string) { this.send({ t: 'frame', turn, image }); }
  sendDrawing(turn: number, image?: string) { this.send({ t: 'drawing', turn, image }); }
  sendNote(turn: number, note: NoteEvent) { this.send({ t: 'note', turn, note }); }
  sendTiles(round: number, data: string) { this.send({ t: 'tiles', round, data }); }
  suggest(preset: string) { if (!this.isHost) this.send({ t: 'suggest', preset }); }
  /** Werewolf. */
  wolfSay(text: string) { const value = text.trim().slice(0, 300); if (value) this.send({ t: 'say', text: value }); }
  wolfAct(target: string) { const phase = this.phase; if (phase.name === 'night') this.send({ t: 'act', night: phase.night, target }); }
  dayVote(target: string) { const phase = this.phase; if (phase.name === 'day') this.send({ t: 'dayVote', day: phase.day, target }); }
  shoot(target: string) { this.send({ t: 'shoot', target }); }
  annotate(target: string, text: string) { this.send({ t: 'annotate', target, text }); }
  /** A note only this player sees. */
  notePrivately(target: string, text: string) {
    const notes = { ...this.wolfNotes }, value = text.trim().slice(0, MAX_NOTE);
    if (value) notes[target] = value; else delete notes[target];
    this.wolfNotes = notes;
  }
  alive(id: string) { const wolf = this.shared?.wolf; return !!wolf && !!this.shared?.order.includes(id) && !wolf.dead.includes(id) && !!this.player(id); }
  nameOf(id: string) { return this.player(id)?.name ?? someoneWhoLeft(); }

  /** A seat's name: the player, or the team's names. */
  seatName(seat: number, fallback?: string) {
    const ids = this.shared?.seats?.[seat] ?? (fallback ? [fallback] : []);
    const names = ids.map((id) => this.player(id)?.name ?? this.streams.flat().find((entry) => entry?.author === id)?.authorName ?? someoneWhoLeft());
    return names.join(' & ') || someoneWhoLeft();
  }

  // ------------------------------------------------------------------ host actions
  updateSettings(patch: Partial<Settings>) {
    if (!this.isHost || !this.shared) return;
    Object.assign(this.shared.settings, $state.snapshot(patch));
    // Old saved settings may lack the newer fields.
    this.shared.settings.customWords ??= []; this.shared.settings.customSongs ??= [];
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.shared.settings)); } catch { /* unavailable */ }
    if ('privateLobby' in patch) this.syncLobby(this.shared.phase.name === 'lobby');
    this.publish();
  }

  /** Host: tell matchmaking whether the lobby takes new players, and whether "join random" may pick it. */
  private syncLobby(open: boolean) {
    this.signal?.send({ t: 'open', open, isPublic: !this.shared?.settings.privateLobby });
  }

  start() {
    const shared = this.shared;
    if (!this.isHost || !shared) return;
    shared.order = shared.players.map((player) => player.id);
    if (isTurnGame(shared.settings)) { this.startWords(); return; }
    if (shared.settings.type === 'werewolf') { this.startWolf(); return; }
    shared.seats = teamsOf(shared.order, shared.settings.teamSize);
    shared.questions = shared.settings.icebreaker ? pickQuestions(shared.seats.length) : undefined;
    const total = totalRounds(shared.settings, shared.order.length);
    this.streams = shared.seats.map(() => new Array(total).fill(null));
    this.broadcast({ t: 'streams', streams: this.streams });
    shared.submitted = {}; shared.votes = {}; shared.tallies = {};
    this.syncLobby(false);
    this.startRound(0);
  }

  backToLobby() {
    if (!this.isHost || !this.shared) return;
    clearTimeout(this.timer); clearTimeout(this.hintTimer);
    this.shared.phase = { name: 'lobby' };
    this.syncLobby(true);
    this.publish();
  }

  private startRound(round: number) {
    const shared = this.shared!, settings = shared.settings, total = totalRounds(settings, shared.order.length), kind = roundKind(settings, round, total), now = Date.now();
    const deadline = settings.speed === 'host' ? 0 : now + roundSeconds(settings, kind, round, total) * 1000;
    shared.phase = { name: 'round', round, total, kind, start: now, deadline };
    this.publish(); this.schedule();
  }

  /** Host: end an untimed round (everyone gets a moment to send what they have). */
  endRound() {
    const shared = this.shared, phase = shared?.phase;
    if (!this.isHost || phase?.name !== 'round') return;
    const deadline = Date.now() + END_ROUND_MS;
    if (phase.deadline && phase.deadline <= deadline) return;
    phase.deadline = deadline;
    this.publish(); this.schedule();
  }

  /** Seats still at the table. */
  private present() { const ids = new Set(this.shared!.players.map((player) => player.id)); return this.shared!.order.filter((id) => ids.has(id)); }

  private finishRound() {
    const shared = this.shared!, phase = shared.phase;
    if (phase.name !== 'round') return;
    const seats = shared.seats?.length ?? 0;
    for (let stream = 0; stream < seats; stream++) {
      if (this.streams[stream]?.[phase.round]) continue;
      const seat = seatFor(stream, phase.round, seats, shared.settings, phase.total), author = shared.seats![seat][0];
      const entry: Entry = { kind: phase.kind, author, authorName: this.seatName(seat), skipped: true };
      if (shared.seats![seat].length > 1) entry.team = [...shared.seats![seat]];
      this.storeEntry(stream, phase.round, entry);
      this.broadcast({ t: 'entry', stream, round: phase.round, entry });
    }
    if (phase.round + 1 < phase.total) this.startRound(phase.round + 1);
    else { shared.phase = { name: 'reveal', stream: 0, step: 0 }; clearTimeout(this.timer); this.publish(); }
  }

  /** Reveal: show the next entry, then the next stream, then voting. */
  advance() {
    const shared = this.shared;
    if (!this.isHost || !shared || shared.phase.name !== 'reveal') return;
    const { stream, step } = shared.phase, last = (this.streams[stream]?.length ?? 1) - 1;
    if (step < last) shared.phase = { name: 'reveal', stream, step: step + 1 };
    else if (stream + 1 < this.streams.length) shared.phase = { name: 'reveal', stream: stream + 1, step: 0 };
    else { this.startVote(this.categories()[0]); return; }
    this.publish();
  }

  candidates(category: VoteCategory) {
    const kind = category === 'art' ? 'sketch' : 'text', keys: string[] = [];
    this.streams.forEach((list, stream) => list.forEach((entry, round) => { if (entry && entry.kind === kind && !entry.skipped) keys.push(entryKey(stream, round)); }));
    return keys;
  }

  private categories(): VoteCategory[] {
    const settings = this.shared!.settings, list: VoteCategory[] = [];
    if (settings.voteArt && this.candidates('art').length) list.push('art');
    if (settings.votePrompt && this.candidates('prompt').length) list.push('prompt');
    return list;
  }

  private startVote(category: VoteCategory | undefined) {
    const shared = this.shared!;
    if (!category) { this.showResults(); return; }
    const seconds = category === 'art' ? shared.settings.voteArtSeconds : shared.settings.votePromptSeconds;
    shared.votes = {};
    shared.phase = { name: 'vote', category, deadline: Date.now() + seconds * 1000 };
    this.publish(); this.schedule();
  }

  private finishVote() {
    const shared = this.shared!, phase = shared.phase;
    if (phase.name !== 'vote') return;
    const counts: Record<string, number> = {};
    for (const key of Object.values(shared.votes)) counts[key] = (counts[key] ?? 0) + 1;
    shared.tallies[phase.category] = counts;
    const order = this.categories();
    this.startVote(order[order.indexOf(phase.category) + 1]);
  }

  private showResults() {
    const shared = this.shared!, winners: Partial<Record<VoteCategory, Winner[]>> = {};
    for (const category of ['art', 'prompt'] as VoteCategory[]) {
      const counts = shared.tallies[category];
      if (!counts) continue;
      const best = Math.max(0, ...Object.values(counts));
      winners[category] = best ? Object.entries(counts).filter(([, votes]) => votes === best).map(([key, votes]) => ({ key, votes })) : [];
    }
    clearTimeout(this.timer);
    shared.phase = { name: 'results', winners };
    this.publish();
  }

  /** Finish a round or vote early once everyone still here is done. */
  private checkProgress() {
    const shared = this.shared;
    if (!this.isHost || !shared) return;
    const phase = shared.phase, present = this.present();
    if (isWolfPhase(phase)) { this.checkWolf(); return; }
    if (phase.name === 'choose' || phase.name === 'draw') {
      const players = new Set(shared.players.map((player) => player.id));
      if (!players.has(phase.artist)) { this.endTurn(this.secret?.word ?? ''); return; }
      const guessers = shared.players.filter((player) => player.id !== phase.artist);
      if (phase.name === 'draw' && guessers.length && guessers.every((player) => shared.guessed?.[player.id] !== undefined)) this.endTurn(this.secret?.word ?? '');
    } else if (phase.name === 'round' && present.every((id) => shared.submitted[id] === phase.round)) this.finishRound();
    else if (phase.name === 'vote') {
      const kind = phase.category === 'art' ? 'sketch' : 'text';
      const voters = shared.players.filter((player) => this.candidates(phase.category).some((key) => { const entry = this.entry(key); return entry?.kind === kind && entry.author !== player.id && !entry.team?.includes(player.id); }));
      if (voters.every((player) => shared.votes[player.id])) this.finishVote();
    }
  }

  private schedule() {
    clearTimeout(this.timer);
    const phase = this.shared?.phase;
    if (!this.isHost || !phase) return;
    if (phase.name === 'round' && !phase.deadline) return;
    if (phase.name === 'round') this.timer = setTimeout(() => this.finishRound(), Math.max(0, phase.deadline - Date.now()) + ROUND_GRACE);
    else if (phase.name === 'vote') this.timer = setTimeout(() => this.finishVote(), Math.max(0, phase.deadline - Date.now()) + VOTE_GRACE);
    else if (phase.name === 'choose') this.timer = setTimeout(() => {
      const words = this.secret?.words ?? [];
      this.beginDraw(words[Math.floor(Math.random() * words.length)] ?? '');
    }, Math.max(0, phase.deadline - Date.now()) + 300);
    else if (phase.name === 'draw') this.timer = setTimeout(() => this.endTurn(this.secret?.word ?? ''), Math.max(0, phase.deadline - Date.now()) + 300);
    else if (phase.name === 'turnEnd') this.timer = setTimeout(() => this.startTurn(phase.turn + 1), Math.max(0, phase.deadline - Date.now()));
    else if (phase.name === 'night') this.timer = setTimeout(() => this.finishNight(), Math.max(0, phase.deadline - Date.now()) + 300);
    else if (phase.name === 'dawn') this.timer = setTimeout(() => this.afterDawn(), Math.max(0, phase.deadline - Date.now()));
    else if (phase.name === 'day') this.timer = setTimeout(() => this.finishDay(), Math.max(0, phase.deadline - Date.now()) + 300);
    else if (phase.name === 'verdict') this.timer = setTimeout(() => this.afterVerdict(), Math.max(0, phase.deadline - Date.now()));
    else if (phase.name === 'hunt') this.timer = setTimeout(() => this.afterHunt(phase.next, phase.round), Math.max(0, phase.deadline - Date.now()) + 300);
  }

  // ------------------------------------------------------------------ guess the word (host)
  private startWords() {
    const shared = this.shared!;
    shared.scores = Object.fromEntries(shared.order.map((id) => [id, 0]));
    shared.guessed = {}; shared.submitted = {}; shared.votes = {}; shared.tallies = {};
    this.streams = []; this.usedWords.clear();
    this.broadcast({ t: 'gallery', drawings: [], reset: true }); this.gallery = []; this.chat = [];
    this.syncLobby(false);
    this.startTurn(0);
  }

  private startTurn(turn: number) {
    const shared = this.shared!, settings = shared.settings, seats = shared.order.length;
    clearTimeout(this.hintTimer);
    const total = totalRounds(settings, seats);
    const present = new Set(shared.players.map((player) => player.id));
    // The seat whose turn it is draws; a seat that left passes to the next one still here.
    let artist: string | undefined;
    for (let step = 0; step < seats && !artist; step++) { const id = shared.order[(turn + step) % seats]; if (present.has(id)) artist = id; }
    if (turn >= total || !artist) { this.showStandings(); return; }
    const count = Math.min(10, Math.max(1, Math.round(settings.wordChoices)));
    const words = pickAnswers(settings, count, this.usedWords);
    this.secret = { turn, words, word: '', reveal: [], notes: [] };
    shared.guessed = {};
    shared.phase = { name: 'choose', turn, total, artist, deadline: Date.now() + settings.chooseSeconds * 1000 };
    this.sendTo(artist, { t: 'choices', turn, words });
    this.publish(); this.schedule();
  }

  private beginDraw(word: string) {
    const shared = this.shared!, phase = shared.phase, secret = this.secret;
    if (phase.name !== 'choose' || !secret) return;
    if (!word) { this.endTurn(''); return; }
    secret.word = word; this.usedWords.add(word);
    // Random reveal order over every character, spaces included.
    const order = chars(word).map((_, index) => index);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    secret.reveal = order;
    const now = Date.now(), settings = shared.settings;
    shared.phase = { name: 'draw', turn: phase.turn, total: phase.total, artist: phase.artist, start: now, deadline: now + settings.drawSeconds * 1000,
      hint: { length: settings.showLength ? chars(word).length : undefined, shown: [] } };
    this.sendTo(phase.artist, { t: 'word', turn: phase.turn, word });
    this.say({ id: settings.type === 'songs' ? 'playing' : 'drawing', name: this.player(phase.artist)?.name });
    this.publish(); this.schedule(); this.scheduleHint();
  }

  /** Reveal characters over time: floor(elapsed / duration × slope × length), always keeping one hidden. */
  private scheduleHint() {
    clearTimeout(this.hintTimer);
    const shared = this.shared!, phase = shared.phase, secret = this.secret;
    if (phase.name !== 'draw' || !secret) return;
    const slope = Math.min(1, Math.max(0, shared.settings.revealSlope)), letters = chars(secret.word), length = letters.length;
    if (slope <= 0 || length < 2) return;
    const next = phase.hint.shown.length + 1;
    if (next > length - 1) return;
    const duration = phase.deadline - phase.start, at = phase.start + next * duration / (slope * length);
    if (at >= phase.deadline) return;
    this.hintTimer = setTimeout(() => {
      const current = this.shared?.phase;
      if (current?.name !== 'draw' || current.turn !== phase.turn) return;
      const index = secret.reveal[current.hint.shown.length];
      current.hint.shown = [...current.hint.shown, [index, letters[index]] as [number, string]].sort((a, b) => a[0] - b[0]);
      this.publish(); this.scheduleHint();
    }, Math.max(0, at - Date.now()));
  }

  private onGuess(from: string, raw: string) {
    const shared = this.shared!, phase = shared.phase, text = raw.trim().slice(0, 100);
    if (!text) return;
    const name = this.player(from)?.name ?? 'anonymous';
    if (phase.name !== 'draw' || !this.secret?.word) { this.post({ from, name, text, kind: 'chat' }); return; }
    const word = this.secret.word, guessed = shared.guessed ??= {}, type = shared.settings.type;
    if (from === phase.artist || guessed[from] !== undefined) {
      // The artist and players who know the word talk among themselves, and can't spell it out.
      if (answerKey(type, text).includes(answerKey(type, word))) return;
      this.post({ from, name, text, kind: 'chat', inner: true });
      return;
    }
    const attempt = answerKey(type, text), answer = answerKey(type, word);
    if (attempt === answer) {
      const left = Math.max(0, phase.deadline - Date.now()) / Math.max(1, phase.deadline - phase.start);
      const points = Math.round(50 + 450 * left);
      const scores = shared.scores ??= {};
      guessed[from] = points;
      scores[from] = (scores[from] ?? 0) + points;
      const guessers = Math.max(1, shared.players.filter((player) => player.id !== phase.artist).length);
      scores[phase.artist] = (scores[phase.artist] ?? 0) + Math.round(points / guessers);
      this.post({ from, name, text: '', notice: { id: type === 'songs' ? 'guessedSong' : 'guessedWord', name }, kind: 'correct' });
      this.publish(); this.checkProgress();
      return;
    }
    this.post({ from, name, text, kind: 'chat' });
    if (answer.length >= 4 && distance(attempt, answer) === 1) this.post({ from, name, text: '', notice: { id: 'close', word: text }, kind: 'close' });
  }

  /** Deliver a chat line to whoever may see it. */
  private post(line: Omit<ChatLine, 'id'>) {
    const shared = this.shared!, phase = shared.phase, full: ChatLine = { ...line, id: ++this.chatSeq };
    for (const player of shared.players) {
      if (line.kind === 'close' && player.id !== line.from) continue;
      if (line.inner && phase.name === 'draw' && player.id !== phase.artist && shared.guessed?.[player.id] === undefined) continue;
      this.sendTo(player.id, { t: 'chat', line: full });
    }
  }
  private say(notice: Notice) { this.post({ from: '', name: '', text: '', notice, kind: 'system' }); }

  private endTurn(word: string) {
    const shared = this.shared!, phase = shared.phase;
    if (phase.name !== 'choose' && phase.name !== 'draw') return;
    clearTimeout(this.hintTimer);
    if (this.secret) this.secret.word ||= word;
    const songs = shared.settings.type === 'songs';
    // A song's performance goes to the gallery, for replays (a drawing comes from the artist instead).
    if (songs && word && phase.name === 'draw' && this.secret?.turn === phase.turn && !this.gallery.some((item) => item.turn === phase.turn)) {
      const drawing: Drawing = { turn: phase.turn, word, author: phase.artist, authorName: this.player(phase.artist)?.name ?? '', notes: [...this.secret.notes] };
      this.gallery = [...this.gallery, drawing];
      this.broadcast({ t: 'gallery', drawings: [drawing] });
    }
    shared.phase = { name: 'turnEnd', turn: phase.turn, total: phase.total, artist: phase.artist, word, deadline: Date.now() + TURN_END_MS };
    this.say(word ? { id: songs ? 'songWas' : 'wordWas', word } : { id: 'skipped' });
    this.publish(); this.schedule();
  }

  private showStandings() {
    clearTimeout(this.timer); clearTimeout(this.hintTimer);
    this.shared!.phase = { name: 'standings' };
    this.publish();
  }

  // ------------------------------------------------------------------ werewolf (host)
  private startWolf() {
    const shared = this.shared!;
    const roles = deal(shared.order, shared.settings.wolfRoles);
    this.wolfSecret = { roles, picks: {}, lastBlessed: {}, seen: {}, night: 0 };
    shared.wolf = { dead: [], revealed: {}, votes: {}, notes: {}, news: [] };
    shared.submitted = {}; shared.votes = {}; shared.tallies = {}; this.streams = [];
    this.broadcast({ t: 'gallery', drawings: [], reset: true }); this.gallery = []; this.chat = [];
    this.wolfSelf = undefined; this.wolfNotes = {};
    this.syncLobby(false);
    this.sendRoles();
    this.startNight(1);
  }

  /** Living players whose role we know (all of them, unless a new host is still hearing from players). */
  private living() { return this.shared!.order.filter((id) => this.alive(id)); }
  private roleOf(id: string) { return this.wolfSecret?.roles[id]; }
  private wolvesAlive() { return this.living().filter((id) => this.roleOf(id) === 'werewolf'); }

  /** Each player's role, and who the other werewolves are. */
  private sendRoles(only?: string) {
    const secret = this.wolfSecret!, wolves = Object.keys(secret.roles).filter((id) => secret.roles[id] === 'werewolf');
    for (const [id, role] of Object.entries(secret.roles)) {
      if (only && id !== only) continue;
      if (!this.shared!.order.includes(id)) continue;
      this.sendTo(id, { t: 'role', role, allies: role === 'werewolf' ? wolves.filter((other) => other !== id) : [], lastBlessed: secret.lastBlessed[id] });
    }
  }

  /** A player (re)connected: a new host learns their role from them; anyone gets back what they knew. */
  private claimRole(from: string, claim: { role: RoleId; pick?: string; night?: number; lastBlessed?: string } | undefined) {
    const secret = this.wolfSecret, phase = this.shared!.phase;
    if (!secret || !this.shared!.order.includes(from)) return;
    if (!secret.roles[from] && claim && isRole(claim.role)) {
      secret.roles[from] = claim.role;
      if (typeof claim.lastBlessed === 'string') secret.lastBlessed[from] = claim.lastBlessed;
      if (phase.name === 'night' && claim.night === phase.night && typeof claim.pick === 'string' && claim.pick) secret.picks[from] = claim.pick;
      // Fellow werewolves learn about each other again as they come back.
      if (claim.role === 'werewolf') { for (const id of Object.keys(secret.roles)) if (secret.roles[id] === 'werewolf') this.sendRoles(id); }
      else this.sendRoles(from);
    } else this.sendRoles(from);
    const role = secret.roles[from];
    for (const [target, wolf] of Object.entries(secret.seen[from] ?? {})) this.sendTo(from, { t: 'seen', target, wolf });
    if (phase.name === 'night') {
      if (secret.picks[from]) this.sendTo(from, { t: 'picked', night: phase.night, target: secret.picks[from] });
      if (role === 'werewolf') this.sendWolfPicks();
    }
    this.checkProgress();
  }

  private sendWolfPicks() {
    const phase = this.shared!.phase, secret = this.wolfSecret!;
    if (phase.name !== 'night') return;
    const wolves = Object.keys(secret.roles).filter((id) => secret.roles[id] === 'werewolf');
    const picks = Object.fromEntries(wolves.filter((id) => secret.picks[id]).map((id) => [id, secret.picks[id]]));
    for (const id of wolves) if (this.alive(id)) this.sendTo(id, { t: 'wolfPicks', night: phase.night, picks });
  }

  private startNight(night: number) {
    const shared = this.shared!, secret = this.wolfSecret!;
    secret.picks = {}; secret.night = night;
    shared.wolf!.votes = {};
    shared.phase = { name: 'night', night, deadline: Date.now() + shared.settings.nightSeconds * 1000 };
    // Priests learn whom they can't bless again.
    for (const id of this.living()) if (this.roleOf(id) === 'priest') this.sendRoles(id);
    this.sendWolfPicks();
    this.say({ id: 'nightFalls', n: night });
    this.publish(); this.schedule();
  }

  private onAct(from: string, night: number, target: string) {
    const shared = this.shared!, phase = shared.phase, secret = this.wolfSecret, role = this.roleOf(from);
    if (phase.name !== 'night' || phase.night !== night || !secret || !role || !this.alive(from) || !this.alive(target)) return;
    if (role === 'werewolf') { if (this.roleOf(target) === 'werewolf') return; }
    else if (role === 'seer') { if (secret.picks[from] || target === from) return; }
    else if (role === 'priest') { if (secret.lastBlessed[from] === target) return; }
    else return;
    secret.picks[from] = target;
    this.sendTo(from, { t: 'picked', night, target });
    if (role === 'werewolf') this.sendWolfPicks();
    if (role === 'seer') {
      const wolf = this.roleOf(target) === 'werewolf';
      (secret.seen[from] ??= {})[target] = wolf;
      this.sendTo(from, { t: 'seen', target, wolf });
    }
    this.checkProgress();
  }

  private kill(id: string): RoleId {
    const wolf = this.shared!.wolf!, role = this.roleOf(id) ?? 'villager';
    if (!wolf.dead.includes(id)) wolf.dead = [...wolf.dead, id];
    wolf.revealed[id] = role;
    delete wolf.votes[id];
    return role;
  }

  private finishNight() {
    const shared = this.shared!, phase = shared.phase, secret = this.wolfSecret!;
    if (phase.name !== 'night') return;
    const living = this.living();
    const victim = plurality(this.wolvesAlive().map((id) => secret.picks[id] ?? ''), 'random');
    const blessed = new Set(living.filter((id) => this.roleOf(id) === 'priest' && secret.picks[id]).map((id) => secret.picks[id]));
    for (const id of living) if (this.roleOf(id) === 'priest') { if (secret.picks[id]) secret.lastBlessed[id] = secret.picks[id]; else delete secret.lastBlessed[id]; }
    const news: Notice[] = [], died = victim && this.alive(victim) && !blessed.has(victim) ? victim : undefined;
    if (died) { const name = this.player(died)?.name; news.push({ id: 'killed', name, role: this.kill(died) }); }
    else news.push({ id: victim && blessed.has(victim) ? 'saved' : 'quietNight' });
    shared.wolf!.news = news;
    for (const line of news) this.say(line);
    shared.phase = { name: 'dawn', night: phase.night, deadline: Date.now() + NEWS_MS, died };
    this.publish(); this.schedule();
  }

  /** A hunter who just died (and is still here) gets their shot before the game goes on. */
  private isHunter(id: string | undefined): id is string { return !!id && this.roleOf(id) === 'hunter' && !!this.player(id); }

  private afterDawn() {
    const phase = this.shared!.phase;
    if (phase.name !== 'dawn') return;
    if (this.isHunter(phase.died)) this.startHunt(phase.died, 'day', phase.night);
    else this.afterHunt('day', phase.night);
  }

  private startHunt(hunter: string, next: 'day' | 'night', round: number) {
    const shared = this.shared!;
    shared.phase = { name: 'hunt', hunter, next, round, deadline: Date.now() + HUNT_MS };
    this.say({ id: 'takesAim', name: this.player(hunter)?.name });
    this.publish(); this.schedule();
  }

  private afterHunt(next: 'day' | 'night', round: number) {
    if (this.endIfWon()) return;
    if (next === 'day') this.startDay(round); else this.startNight(round + 1);
  }

  private startDay(day: number) {
    const shared = this.shared!;
    shared.wolf!.votes = {};
    shared.phase = { name: 'day', day, deadline: Date.now() + shared.settings.daySeconds * 1000 };
    this.say({ id: 'day', n: day });
    this.publish(); this.schedule();
  }

  /** Host: end the day (or night) sooner, after a short moment for last changes. */
  endWolfPhase() {
    const phase = this.shared?.phase;
    if (!this.isHost || (phase?.name !== 'day' && phase?.name !== 'night')) return;
    const deadline = Date.now() + END_ROUND_MS;
    if (phase.deadline <= deadline) return;
    phase.deadline = deadline;
    this.publish(); this.schedule();
  }

  private finishDay() {
    const shared = this.shared!, phase = shared.phase, wolf = shared.wolf!;
    if (phase.name !== 'day') return;
    const living = new Set(this.living());
    const out = plurality(Object.entries(wolf.votes).filter(([voter, target]) => living.has(voter) && living.has(target)).map(([, target]) => target), 'none');
    wolf.news = out ? [{ id: 'votedOut', name: this.player(out)?.name, role: this.kill(out) }] : [{ id: Object.keys(wolf.votes).length ? 'tied' : 'noVotes' }];
    for (const line of wolf.news) this.say(line);
    shared.phase = { name: 'verdict', day: phase.day, deadline: Date.now() + NEWS_MS, died: out || undefined };
    this.publish(); this.schedule();
  }

  private afterVerdict() {
    const shared = this.shared!, phase = shared.phase;
    if (phase.name !== 'verdict') return;
    if (this.isHunter(phase.died)) this.startHunt(phase.died, 'night', phase.day);
    else this.afterHunt('night', phase.day);
  }

  /** End the game once a side has won; every role is shown. */
  private endIfWon() {
    const shared = this.shared!, secret = this.wolfSecret!, living = this.living();
    if (living.some((id) => !secret.roles[id])) return false;
    const winner = winnerOf(living.map((id) => secret.roles[id]));
    if (!winner) return false;
    clearTimeout(this.timer);
    shared.wolf!.revealed = { ...secret.roles }; shared.wolf!.votes = {};
    shared.wolf!.news = [{ id: winner === 'village' ? 'villageWins' : 'wolvesWin' }];
    this.say(shared.wolf!.news[0]);
    shared.phase = { name: 'wolfEnd', winner };
    this.publish();
    return true;
  }

  /** Someone left or reconnected, or a pick came in: finish the night once everyone with a power has used it. */
  private checkWolf() {
    const shared = this.shared!, phase = shared.phase, secret = this.wolfSecret;
    if (!secret || phase.name === 'wolfEnd') return;
    if (phase.name === 'hunt' && !this.player(phase.hunter)) { this.afterHunt(phase.next, phase.round); return; }
    if (phase.name !== 'night') { if (phase.name === 'day' && this.endIfWon()) return; return; }
    if (this.endIfWon()) return;
    const living = this.living();
    if (living.some((id) => !secret.roles[id])) return;
    const acting = living.filter((id) => ROLES[secret.roles[id]].verb);
    if (acting.length && acting.every((id) => secret.picks[id])) this.finishNight();
  }

  private onSay(from: string, raw: string) {
    const shared = this.shared!, phase = shared.phase, text = raw.trim().slice(0, 300);
    if (!text || !isWolfPhase(phase) || !shared.order.includes(from)) return;
    const name = this.nameOf(from), everyone = shared.players.map((player) => player.id);
    if (phase.name === 'wolfEnd') { this.deliver(everyone, { from, name, text, kind: 'chat' }); return; }
    if (!this.alive(from)) { this.deliver(everyone.filter((id) => !this.alive(id)), { from, name, text, kind: 'ghost' }); return; }
    if (phase.name === 'night') {
      if (this.roleOf(from) !== 'werewolf') return;
      this.deliver(this.wolvesAlive(), { from, name, text, kind: 'wolf' });
      return;
    }
    this.deliver(everyone, { from, name, text, kind: 'chat' });
  }

  private deliver(ids: string[], line: Omit<ChatLine, 'id'>) {
    const full: ChatLine = { ...line, id: ++this.chatSeq };
    for (const id of ids) this.sendTo(id, { t: 'chat', line: full });
  }
}


export const session = new Session();
