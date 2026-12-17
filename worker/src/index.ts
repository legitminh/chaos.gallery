/**
 * chaos gallery signaling: matchmaking and WebRTC handshakes. Game traffic is peer to peer and never comes here.
 *
 *   GET /ws    WebSocket. One global Durable Object holds every lobby; sockets hibernate between messages,
 *              so an idle lobby costs nothing. `?resume=CODE.id.key` takes back the seat of a connection that
 *              dropped less than GRACE_MS ago (`&live=1` when the page never closed).
 *   GET /ice   ICE servers for RTCPeerConnection: Google STUN, plus Cloudflare TURN when TURN_KEY_ID and
 *              TURN_KEY_TOKEN are set (players on strict NATs need TURN to connect at all).
 */
import { DurableObject } from 'cloudflare:workers';

interface Env {
  MATCHMAKER: DurableObjectNamespace<Matchmaker>;
  ALLOWED_ORIGINS?: string;
  TURN_KEY_ID?: string;
  TURN_KEY_TOKEN?: string;
}

const MAX_PLAYERS = 16;
/** How long a dropped player (closed or reloaded page, lost network) keeps their place in the lobby. */
const GRACE_MS = 15_000;
/** Close code for a connection whose seat was taken over by a newer one. */
const REPLACED = 4000;
const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

function allowedOrigin(request: Request, env: Env) {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((item) => item.trim()).filter(Boolean);
  if (!allowed.length) return origin || '*';
  return allowed.includes(origin) ? origin : undefined;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), origin = allowedOrigin(request, env);
    const cors: Record<string, string> = origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET', Vary: 'Origin' } : {};
    if (request.method === 'OPTIONS') return new Response(null, { status: origin ? 204 : 403, headers: cors });
    if (!origin) return new Response('origin not allowed', { status: 403 });
    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
      return env.MATCHMAKER.getByName('global').fetch(request);
    }
    if (url.pathname === '/ice') return Response.json({ iceServers: await iceServers(env) }, { headers: { ...cors, 'Cache-Control': 'no-store' } });
    if (url.pathname === '/') return new Response('chaos gallery signaling', { headers: cors });
    return new Response('not found', { status: 404, headers: cors });
  }
};

async function iceServers(env: Env): Promise<unknown[]> {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return STUN;
  try {
    const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 6 * 60 * 60 })
    });
    if (!response.ok) return STUN;
    const body = await response.json() as { iceServers: unknown };
    const servers = Array.isArray(body.iceServers) ? body.iceServers : [body.iceServers];
    // Port 53 is blocked by browsers; drop those URLs.
    return servers.map((server) => {
      const entry = server as { urls: string | string[] };
      const urls = (Array.isArray(entry.urls) ? entry.urls : [entry.urls]).filter((item) => !/:53\b/.test(item));
      return { ...entry, urls };
    });
  } catch { return STUN; }
}

interface Lobby {
  code: string; host: string; members: string[]; open: boolean; isPublic: boolean;
  /** Each member's secret, which takes their seat back. Absent on lobbies saved before seats were held. */
  keys?: Record<string, string>;
  /** Members whose connection dropped, and when their seat is given up. */
  away?: Record<string, number>;
}
interface Attachment { id: string; key?: string; code?: string }

type ClientMessage =
  | { t: 'host'; isPublic?: boolean }
  | { t: 'join'; code?: string; random?: boolean }
  | { t: 'signal'; to: string; data: unknown }
  /** `isPublic` (optional): whether "join random" may pick the lobby. */
  | { t: 'open'; open: boolean; isPublic?: boolean }
  | { t: 'leave' };

export class Matchmaker extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keepalive pings are answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url), [code, member, secret] = (url.searchParams.get('resume') ?? '').split('.');
    const lobby = code && member && secret ? await this.load(code) : undefined;
    const pair = new WebSocketPair();
    if (lobby?.members.includes(member) && lobby.keys?.[member] === secret) {
      // The old connection may not have been noticed as closed yet: this one replaces it.
      for (const old of this.ctx.getWebSockets(member)) { this.attach(old, { id: member }); try { old.close(REPLACED, 'replaced'); } catch { /* closed */ } }
      this.ctx.acceptWebSocket(pair[1], [member]);
      this.attach(pair[1], { id: member, key: secret, code });
      if (lobby.away) delete lobby.away[member];
      await this.save(lobby);
      this.send(pair[1], { t: 'welcome', id: member, key: secret, resumed: true });
      this.send(pair[1], { t: 'joined', code, id: member, host: lobby.host, members: lobby.members });
      this.broadcast(lobby, { t: 'peer-back', id: member, host: lobby.host, fresh: url.searchParams.get('live') !== '1' }, member);
    } else {
      const id = this.randomId(10), key = this.randomId(22);
      this.ctx.acceptWebSocket(pair[1], [id]);
      this.attach(pair[1], { id, key });
      this.send(pair[1], { t: 'welcome', id, key });
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 64 * 1024) return;
    let message: ClientMessage;
    try { message = JSON.parse(raw); } catch { return; }
    const self = ws.deserializeAttachment() as Attachment;
    switch (message.t) {
      case 'host': {
        await this.leave(ws, self);
        const code = await this.newCode();
        const lobby: Lobby = { code, host: self.id, members: [self.id], open: true, isPublic: message.isPublic !== false, keys: self.key ? { [self.id]: self.key } : {} };
        await this.save(lobby); this.attach(ws, { ...self, code });
        this.send(ws, { t: 'joined', code, id: self.id, host: self.id, members: lobby.members });
        break;
      }
      case 'join': {
        await this.leave(ws, self);
        const lobby = message.random ? await this.randomLobby() : message.code ? await this.load(message.code) : undefined;
        if (!lobby) { this.send(ws, { t: 'error', code: message.random ? 'no-lobby' : 'not-found' }); break; }
        if (!lobby.open) { this.send(ws, { t: 'error', code: 'in-game' }); break; }
        if (lobby.members.length >= MAX_PLAYERS) { this.send(ws, { t: 'error', code: 'full' }); break; }
        lobby.members.push(self.id);
        if (self.key) (lobby.keys ??= {})[self.id] = self.key;
        await this.save(lobby); this.attach(ws, { ...self, code: lobby.code });
        this.send(ws, { t: 'joined', code: lobby.code, id: self.id, host: lobby.host, members: lobby.members });
        this.broadcast(lobby, { t: 'peer-join', id: self.id }, self.id);
        break;
      }
      case 'signal': {
        // Only between members of the same lobby.
        const target = this.socket(message.to), other = target?.deserializeAttachment() as Attachment | undefined;
        if (target && self.code && other?.code === self.code) this.send(target, { t: 'signal', from: self.id, data: message.data });
        break;
      }
      case 'open': {
        const lobby = self.code ? await this.load(self.code) : undefined;
        if (lobby && lobby.host === self.id) {
          lobby.open = !!message.open;
          if (typeof message.isPublic === 'boolean') lobby.isPublic = message.isPublic;
          await this.save(lobby);
        }
        break;
      }
      case 'leave': await this.leave(ws, self); break;
    }
  }

  async webSocketClose(ws: WebSocket) {
    // Answer the close, or the other side waits for it.
    try { ws.close(); } catch { /* already closed */ }
    await this.drop(ws);
  }
  async webSocketError(ws: WebSocket) { await this.drop(ws); }

  /** A connection closed without leaving: hold the seat for a while, in case the player comes back. */
  private async drop(ws: WebSocket) {
    const self = ws.deserializeAttachment() as Attachment, lobby = self.code ? await this.load(self.code) : undefined;
    // An error and a close can both report the same connection.
    if (!lobby?.members.includes(self.id) || lobby.away?.[self.id]) return;
    if (!self.key) { await this.remove(lobby, self.id); return; }
    const until = Date.now() + GRACE_MS;
    (lobby.away ??= {})[self.id] = until;
    // A running game needs its host now; in the lobby the others wait for the host to come back.
    if (lobby.host === self.id && !lobby.open) lobby.host = this.nextHost(lobby) ?? lobby.host;
    await this.save(lobby);
    this.broadcast(lobby, { t: 'peer-away', id: self.id, host: lobby.host }, self.id);
    await this.wakeAt(until);
  }

  /** Give up the seats whose time ran out. */
  async alarm() {
    let next = Infinity;
    for (const lobby of (await this.ctx.storage.list<Lobby>({ prefix: 'lobby:' })).values()) {
      const away = Object.entries(lobby.away ?? {}), now = Date.now();
      for (const [id, until] of away) if (until <= now) await this.remove(lobby, id); else next = Math.min(next, until);
    }
    if (next < Infinity) await this.wakeAt(next);
  }
  private async wakeAt(time: number) {
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > time) await this.ctx.storage.setAlarm(time);
  }

  /** The player chose to leave. */
  private async leave(ws: WebSocket, self: Attachment) {
    if (!self.code) return;
    const lobby = await this.load(self.code);
    this.attach(ws, { id: self.id, key: self.key });
    if (lobby) await this.remove(lobby, self.id);
  }

  /** Remove a member; the next member to have joined becomes host, and an empty lobby disappears. */
  private async remove(lobby: Lobby, id: string) {
    lobby.members = lobby.members.filter((member) => member !== id);
    if (lobby.away) delete lobby.away[id];
    if (lobby.keys) delete lobby.keys[id];
    if (!lobby.members.length) { await this.ctx.storage.delete(`lobby:${lobby.code}`); return; }
    if (lobby.host === id) lobby.host = this.nextHost(lobby) ?? lobby.members[0];
    await this.save(lobby);
    this.broadcast(lobby, { t: 'peer-leave', id, host: lobby.host });
  }
  /** The first member to have joined who is connected. */
  private nextHost(lobby: Lobby) { return lobby.members.find((member) => !lobby.away?.[member]); }

  private async randomLobby() {
    const lobbies = await this.ctx.storage.list<Lobby>({ prefix: 'lobby:' });
    const candidates: Lobby[] = [];
    for (const lobby of lobbies.values()) {
      if (lobby.away?.[lobby.host]) continue;
      if (!this.socket(lobby.host)) { await this.ctx.storage.delete(`lobby:${lobby.code}`); continue; }
      if (lobby.isPublic && lobby.open && lobby.members.length < MAX_PLAYERS) candidates.push(lobby);
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private async newCode() {
    for (;;) { const code = this.randomId(5); if (!await this.load(code)) return code; }
  }
  private randomId(length: number) {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return [...bytes].map((byte) => CODE_ALPHABET[byte & 63]).join('');
  }
  private load(code: string) { return this.ctx.storage.get<Lobby>(`lobby:${code}`); }
  private save(lobby: Lobby) { return this.ctx.storage.put(`lobby:${lobby.code}`, lobby); }
  private attach(ws: WebSocket, attachment: Attachment) { ws.serializeAttachment(attachment); }
  /** A member's open connection (one it replaced may still be closing). */
  private socket(id: string) { return this.ctx.getWebSockets(id).find((ws) => ws.readyState === WebSocket.OPEN); }
  private send(ws: WebSocket, message: unknown) { try { ws.send(JSON.stringify(message)); } catch { /* closed */ } }
  private broadcast(lobby: Lobby, message: unknown, except?: string) {
    for (const member of lobby.members) if (member !== except) { const ws = this.socket(member); if (ws) this.send(ws, message); }
  }
}
