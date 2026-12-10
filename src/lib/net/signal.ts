/** WebSocket client for the matchmaking Worker (see worker/src/index.ts). */

export const SIGNAL_URL: string = (import.meta.env.VITE_SIGNAL_URL as string | undefined)
  ?? (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? `http://${location.hostname}:8787` : '');

export type ServerMessage =
  | { t: 'welcome'; id: string }
  | { t: 'joined'; code: string; id: string; host: string; members: string[] }
  | { t: 'peer-join'; id: string }
  | { t: 'peer-leave'; id: string; host: string }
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
  private ws?: WebSocket;
  private ping?: ReturnType<typeof setInterval>;
  private closedByUs = false;
  onmessage: (message: ServerMessage) => void = () => {};
  onclose: () => void = () => {};

  async connect(): Promise<string> {
    if (!SIGNAL_URL) throw new Error('no matchmaking server is configured (VITE_SIGNAL_URL)');
    const url = SIGNAL_URL.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
    return await new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws; this.closedByUs = false;
      const fail = () => reject(new Error('could not reach the matchmaking server'));
      ws.onerror = fail;
      ws.onclose = () => { clearInterval(this.ping); fail(); if (!this.closedByUs) this.onclose(); };
      ws.onmessage = (event) => {
        if (event.data === 'pong') return;
        let message: ServerMessage;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.t === 'welcome') { this.id = message.id; resolve(message.id); return; }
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
