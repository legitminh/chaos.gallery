/**
 * A lobby and its game. The host is authoritative: peers send requests (submit, vote) and the host
 * broadcasts the shared state. Every peer keeps a full replica, so when the host leaves the next
 * player to have joined takes over without losing the game.
 */
import { SignalClient, type ServerMessage, type SignalData } from '../net/signal';
import { Peer } from '../net/peer';
import { profile, displayName } from '../profile.svelte';
import { roundKind, roundSeconds, seatFor, streamFor, totalRounds } from './rules';
import { DEFAULT_SETTINGS, entryKey, parseKey, type Entry, type HostMessage, type PeerMessage, type Settings, type Shared, type VoteCategory, type Winner } from './types';

const SETTINGS_KEY = 'chaos-library:host-settings';
/** Late submissions (auto-submitted at the deadline) get this long to arrive. */
const ROUND_GRACE = 4000;
const VOTE_GRACE = 1500;
const CONNECT_TIMEOUT = 20_000;

const ERRORS: Record<string, string> = {
  'no-lobby': 'no open lobby right now. host one?',
  'not-found': 'no lobby with that code.',
  'in-game': 'that lobby is in a game. try again when it ends.',
  full: 'that lobby is full.'
};

function savedSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}

export class Session {
  status = $state<'idle' | 'connecting' | 'joined'>('idle');
  error = $state('');
  selfId = $state('');
  shared = $state<Shared | null>(null);
  streams = $state.raw<(Entry | null)[][]>([]);
  avatars = $state<Record<string, string>>({});
  /** True once this player can talk to the host (always true for the host). */
  linked = $state(false);
  /** Host clock minus ours, so deadlines read the same everywhere. */
  private clockOffset = 0;
  private signal?: SignalClient;
  private peers = new Map<string, Peer>();
  private timer?: ReturnType<typeof setTimeout>;
  private connectTimer?: ReturnType<typeof setTimeout>;

  get isHost() { return !!this.shared && this.shared.hostId === this.selfId; }
  get phase() { return this.shared?.phase ?? { name: 'lobby' as const }; }
  /** A host-clock time on our clock. */
  local(time: number) { return time - this.clockOffset; }
  player(id: string) { return this.shared?.players.find((player) => player.id === id); }
  seat(id = this.selfId) { return this.shared?.order.indexOf(id) ?? -1; }

  // ------------------------------------------------------------------ lobby entry
  async host() { await this.open({ t: 'host' }); }
  async joinRandom() { await this.open({ t: 'join', random: true }); }
  async joinCode(code: string) { await this.open({ t: 'join', code: code.trim() }); }

  private async open(request: { t: 'host' } | { t: 'join'; code?: string; random?: boolean }) {
    this.reset(); this.status = 'connecting';
    const signal = new SignalClient();
    this.signal = signal;
    signal.onmessage = (message) => { if (this.signal === signal) this.onServer(message); };
    signal.onclose = () => { if (this.signal === signal) this.fail('lost the connection to the matchmaking server.'); };
    try { this.selfId = await signal.connect(); }
    catch (cause) { if (this.signal === signal) this.fail((cause as Error).message); return; }
    signal.send(request);
  }

  leave() {
    this.reset();
    this.status = 'idle';
  }

  private fail(message: string) { this.reset(); this.status = 'idle'; this.error = message; }

  private reset() {
    clearTimeout(this.timer); clearTimeout(this.connectTimer);
    for (const peer of this.peers.values()) { peer.onclose = () => {}; peer.close(); }
    this.peers.clear();
    const signal = this.signal; this.signal = undefined; signal?.close();
    this.shared = null; this.streams = []; this.avatars = {}; this.linked = false; this.error = ''; this.clockOffset = 0;
  }

  // ------------------------------------------------------------------ server messages
  private onServer(message: ServerMessage) {
    switch (message.t) {
      case 'error': this.fail(ERRORS[message.code] ?? 'something went wrong.'); break;
      case 'joined':
        this.status = 'joined';
        if (message.host === this.selfId) {
          this.shared = { code: message.code, hostId: this.selfId, players: [{ id: this.selfId, name: displayName(profile.name) }], settings: savedSettings(),
            phase: { name: 'lobby' }, order: [], submitted: {}, votes: {}, tallies: {} };
          if (profile.avatar) this.avatars = { [this.selfId]: profile.avatar };
          this.linked = true;
        } else this.connectToHost(message.host);
        break;
      case 'signal': this.onSignal(message.from, message.data); break;
      case 'peer-join': break;
      case 'peer-leave': this.onPeerLeave(message.id, message.host); break;
    }
  }

  private onSignal(from: string, data: SignalData) {
    let peer = this.peers.get(from);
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
    for (const peer of this.peers.values()) { peer.onclose = () => {}; peer.close(); }
    this.peers.clear();
    clearTimeout(this.connectTimer);
    this.connectTimer = setTimeout(() => { if (!this.linked) this.fail('could not connect to the host. a strict network (school, work, mobile) may block direct connections.'); }, CONNECT_TIMEOUT);
    void Peer.create(hostId, false, (out) => this.signal?.send({ t: 'signal', to: hostId, data: out }), true).then((peer) => {
      if (!this.signal) { peer.close(); return; }
      this.peers.set(hostId, peer);
      peer.onopen = () => {
        clearTimeout(this.connectTimer); this.linked = true;
        peer.send({ t: 'hello', name: displayName(profile.name), avatar: profile.avatar } satisfies PeerMessage);
      };
      peer.onmessage = (raw) => this.onHost(raw as HostMessage);
      peer.onclose = () => { if (this.peers.get(hostId) === peer) { this.peers.delete(hostId); this.linked = false; } };
    });
  }

  private onPeerLeave(id: string, host: string) {
    const peer = this.peers.get(id);
    if (peer) { peer.onclose = () => {}; peer.close(); this.peers.delete(id); }
    const shared = this.shared;
    if (!shared) { if (host !== this.selfId) this.connectToHost(host); return; }
    const hostChanged = shared.hostId !== host;
    shared.players = shared.players.filter((player) => player.id !== id);
    if (hostChanged) {
      shared.hostId = host;
      if (host === this.selfId) this.becomeHost();
      else this.connectToHost(host);
      return;
    }
    if (this.isHost) { this.publish(); this.checkProgress(); }
  }

  /** Take over a running lobby from our replica. */
  private becomeHost() {
    const shared = this.shared!;
    const phase = shared.phase;
    if (phase.name === 'round' || phase.name === 'vote') phase.deadline = this.local(phase.deadline);
    this.clockOffset = 0; this.linked = true;
    clearTimeout(this.connectTimer);
    this.signal?.send({ t: 'open', open: phase.name === 'lobby' });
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
    }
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
        if (existing) existing.name = name; else shared.players.push({ id: from, name });
        if (typeof message.avatar === 'string' && message.avatar.length < 200_000) {
          this.avatars = { ...this.avatars, [from]: message.avatar };
          this.broadcast({ t: 'avatars', avatars: { [from]: message.avatar } }, message.t === 'hello' ? from : undefined);
        }
        if (message.t === 'hello' && from !== this.selfId) {
          const peer = this.peers.get(from);
          peer?.send({ t: 'avatars', avatars: $state.snapshot(this.avatars) });
          if (this.streams.length) peer?.send({ t: 'streams', streams: this.streams });
        }
        this.publish();
        break;
      }
      case 'submit': {
        const phase = shared.phase;
        if (phase.name !== 'round' || message.round !== phase.round) return;
        const seat = shared.order.indexOf(from);
        if (seat < 0) return;
        const stream = streamFor(seat, phase.round, shared.order.length);
        const entry: Entry = { kind: phase.kind, author: from, authorName: this.player(from)?.name ?? 'anonymous' };
        if (phase.kind === 'text') entry.text = String(message.entry.text ?? '').slice(0, 200);
        else if (typeof message.entry.image === 'string' && message.entry.image.startsWith('data:image/') && message.entry.image.length < 3_000_000) entry.image = message.entry.image;
        if (!entry.text && !entry.image) entry.skipped = true;
        this.storeEntry(stream, phase.round, entry);
        this.broadcast({ t: 'entry', stream, round: phase.round, entry });
        shared.submitted[from] = phase.round;
        this.publish(); this.checkProgress();
        break;
      }
      case 'vote': {
        const phase = shared.phase;
        if (phase.name !== 'vote' || phase.category !== message.category) return;
        const entry = this.entry(message.key);
        if (!entry || entry.skipped || entry.author === from || entry.kind !== (phase.category === 'art' ? 'sketch' : 'text')) return;
        shared.votes[from] = message.key;
        this.publish(); this.checkProgress();
        break;
      }
    }
  }

  entry(key: string) { const [stream, round] = parseKey(key); return this.streams[stream]?.[round] ?? undefined; }

  // ------------------------------------------------------------------ player actions
  updateProfile() { if (this.status === 'joined') this.send({ t: 'profile', name: displayName(profile.name), avatar: profile.avatar }); }
  submit(round: number, entry: Pick<Entry, 'text' | 'image'>) { this.send({ t: 'submit', round, entry: entry as Entry }); }
  vote(category: VoteCategory, key: string) { this.send({ t: 'vote', category, key }); }

  // ------------------------------------------------------------------ host actions
  updateSettings(patch: Partial<Settings>) {
    if (!this.isHost || !this.shared) return;
    Object.assign(this.shared.settings, patch);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.shared.settings)); } catch { /* unavailable */ }
    this.publish();
  }

  start() {
    const shared = this.shared;
    if (!this.isHost || !shared) return;
    shared.order = shared.players.map((player) => player.id);
    const total = totalRounds(shared.settings, shared.order.length);
    this.streams = shared.order.map(() => new Array(total).fill(null));
    this.broadcast({ t: 'streams', streams: this.streams });
    shared.submitted = {}; shared.votes = {}; shared.tallies = {};
    this.signal?.send({ t: 'open', open: false });
    this.startRound(0);
  }

  backToLobby() {
    if (!this.isHost || !this.shared) return;
    clearTimeout(this.timer);
    this.shared.phase = { name: 'lobby' };
    this.signal?.send({ t: 'open', open: true });
    this.publish();
  }

  private startRound(round: number) {
    const shared = this.shared!, kind = roundKind(round);
    shared.phase = { name: 'round', round, total: totalRounds(shared.settings, shared.order.length), kind, deadline: Date.now() + roundSeconds(shared.settings, kind) * 1000 };
    this.publish(); this.schedule();
  }

  /** Seats still at the table. */
  private present() { const ids = new Set(this.shared!.players.map((player) => player.id)); return this.shared!.order.filter((id) => ids.has(id)); }

  private finishRound() {
    const shared = this.shared!, phase = shared.phase;
    if (phase.name !== 'round') return;
    const seats = shared.order.length;
    for (let stream = 0; stream < seats; stream++) {
      if (this.streams[stream]?.[phase.round]) continue;
      const author = shared.order[seatFor(stream, phase.round, seats)];
      const entry: Entry = { kind: phase.kind, author, authorName: this.player(author)?.name ?? 'someone who left', skipped: true };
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
    if (phase.name === 'round' && present.every((id) => shared.submitted[id] === phase.round)) this.finishRound();
    else if (phase.name === 'vote') {
      const kind = phase.category === 'art' ? 'sketch' : 'text';
      const voters = shared.players.filter((player) => this.candidates(phase.category).some((key) => { const entry = this.entry(key); return entry?.kind === kind && entry.author !== player.id; }));
      if (voters.every((player) => shared.votes[player.id])) this.finishVote();
    }
  }

  private schedule() {
    clearTimeout(this.timer);
    const phase = this.shared?.phase;
    if (!this.isHost || !phase) return;
    if (phase.name === 'round') this.timer = setTimeout(() => this.finishRound(), Math.max(0, phase.deadline - Date.now()) + ROUND_GRACE);
    else if (phase.name === 'vote') this.timer = setTimeout(() => this.finishVote(), Math.max(0, phase.deadline - Date.now()) + VOTE_GRACE);
  }
}

export const session = new Session();
