import type { Seat } from './seat';

/** WebSocket client for the matchmaking Worker (see worker/src/index.ts). */

export const SIGNAL_URL: string = (import.meta.env.VITE_SIGNAL_URL as string | undefined)
  ?? (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? `http://${location.hostname}:8787` : '');

/** Close code when the seat was taken over by a newer connection. */
export const REPLACED = 4000;

export type ServerMessage =
  /** `key` takes the seat back after a dropped connection; `resumed` when this connection did. */
  | { t: 'welcome'; id: string; key?: string; resumed?: boolean }
  | { t: 'joined'; code: string; id: string; host: string; members: string[] }
  | { t: 'peer-join'; id: string }
  | { t: 'peer-leave'; id: string; host: string }
  /** A player's connection dropped; their seat is held for a while. */
  | { t: 'peer-away'; id: string; host: string }
  /** They are back; `fresh` when their page was closed and lost the game's state. */
  | { t: 'peer-back'; id: string; host: string; fresh: boolean }
  | { t: 'signal'; from: string; data: SignalData }
  | { t: 'error'; code: 'no-lobby' | 'not-found' | 'in-game' | 'full' };

export type SignalData = { sdp: RTCSessionDescriptionInit } | { candidate: RTCIceCandidateInit } | { reset: true };

export type ClientMessage =
  | { t: 'host'; isPublic?: boolean }
  | { t: 'join'; code?: string; random?: boolean }
  | { t: 'signal'; to: string; data: SignalData }
  | { t: 'open'; open: boolean; isPublic?: boolean }
  | { t: 'leave' };

export class SignalClient {
  id = '';
  key?: string;
  private ws?: WebSocket;
  private ping?: ReturnType<typeof setInterval>;
  private closedByUs = false;
  onmessage: (message: ServerMessage) => void = () => {};
  /** Not called when we closed it. `REPLACED`: another tab took the seat. */
  onclose: (code: number) => void = () => {};

  /** Connect, taking `seat` back if it is given. Resolves to whether the seat was still there. */
  async connect(seat?: Seat, live = false): Promise<boolean> {
    if (!SIGNAL_URL) throw new Error('no matchmaking server is configured (VITE_SIGNAL_URL)');
    const url = SIGNAL_URL.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws'
      + (seat ? `?resume=${encodeURIComponent(`${seat.code}.${seat.id}.${seat.key}`)}${live ? '&live=1' : ''}` : '');
    return await new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws; this.closedByUs = false;
      const fail = () => reject(new Error('could not reach the matchmaking server'));
      ws.onerror = fail;
      ws.onclose = (event) => { clearInterval(this.ping); fail(); if (!this.closedByUs) this.onclose(event.code); };
      ws.onmessage = (event) => {
        if (event.data === 'pong') return;
        let message: ServerMessage;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.t === 'welcome') { this.id = message.id; this.key = message.key; resolve(!!message.resumed); return; }
        this.onmessage(message);
      };
      this.ping = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send('ping'); }, 25_000);
    });
  }

  send(message: ClientMessage) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message)); }

  close() {
    this.closedByUs = true; clearInterval(this.ping);
    try { this.send({ t: 'leave' }); this.ws?.close(); } catch { /* already closed */ }
    this.ws = undefined;
  }
}

let iceCache: { at: number; servers: RTCIceServer[] } | undefined;
export async function iceServers(): Promise<RTCIceServer[]> {
  if (iceCache && Date.now() - iceCache.at < 60 * 60 * 1000) return iceCache.servers;
  try {
    const response = await fetch(SIGNAL_URL.replace(/\/$/, '') + '/ice');
    const body = await response.json() as { iceServers: RTCIceServer[] };
    iceCache = { at: Date.now(), servers: body.iceServers };
    return body.iceServers;
  } catch { return [{ urls: 'stun:stun.l.google.com:19302' }]; }
}
