/**
 * One WebRTC data channel to another player, with "perfect negotiation" and chunking so large
 * messages (sketches) fit under every browser's per-message limit.
 */
import { iceServers, type SignalData } from './signal';

const CHUNK = 16 * 1024;
const MAX_BUFFERED = 1024 * 1024;

export class Peer {
  readonly pc: RTCPeerConnection;
  private channel?: RTCDataChannel;
  private makingOffer = false;
  private ignoreOffer = false;
  private queue: string[] = [];
  private pending = new Map<string, { parts: string[]; got: number }>();
  private seq = 0;
  onmessage: (data: unknown) => void = () => {};
  onopen: () => void = () => {};
  onclose: () => void = () => {};
  closed = false;

  /** `polite` peers yield when both sides offer at once. The joiner opens the channel. */
  private constructor(readonly id: string, private readonly polite: boolean, servers: RTCIceServer[], private readonly signal: (data: SignalData) => void, initiator: boolean) {
    this.pc = new RTCPeerConnection({ iceServers: servers });
    this.pc.onicecandidate = ({ candidate }) => { if (candidate) signal({ candidate: candidate.toJSON() }); };
    this.pc.onnegotiationneeded = async () => {
      try { this.makingOffer = true; await this.pc.setLocalDescription(); signal({ sdp: this.pc.localDescription!.toJSON() }); }
      catch (cause) { console.warn('offer failed', cause); } finally { this.makingOffer = false; }
    };
    this.pc.onconnectionstatechange = () => {
      if (this.pc.connectionState === 'failed') this.pc.restartIce();
      if (this.pc.connectionState === 'closed') this.close();
    };
    this.pc.ondatachannel = ({ channel }) => this.setup(channel);
    if (initiator) this.setup(this.pc.createDataChannel('game', { ordered: true }));
  }

  static async create(id: string, polite: boolean, signal: (data: SignalData) => void, initiator: boolean) {
    return new Peer(id, polite, await iceServers(), signal, initiator);
  }

  private setup(channel: RTCDataChannel) {
    this.channel = channel;
    channel.bufferedAmountLowThreshold = MAX_BUFFERED / 4;
    channel.onopen = () => { this.flush(); this.onopen(); };
    channel.onclose = () => this.close();
    channel.onbufferedamountlow = () => this.flush();
    channel.onmessage = (event) => this.receive(String(event.data));
  }

  async handle(data: SignalData) {
    try {
      if ('sdp' in data) {
        const collision = data.sdp.type === 'offer' && (this.makingOffer || this.pc.signalingState !== 'stable');
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) return;
        await this.pc.setRemoteDescription(data.sdp);
        if (data.sdp.type === 'offer') { await this.pc.setLocalDescription(); this.signal({ sdp: this.pc.localDescription!.toJSON() }); }
      } else if ('candidate' in data) {
        try { await this.pc.addIceCandidate(data.candidate); } catch (cause) { if (!this.ignoreOffer) throw cause; }
      }
    } catch (cause) { console.warn('signal failed', cause); }
  }

  get open() { return this.channel?.readyState === 'open'; }

  send(message: unknown) {
    const text = JSON.stringify(message);
    if (text.length <= CHUNK) this.queue.push('0' + text);
    else {
      const id = (this.seq++).toString(36), count = Math.ceil(text.length / CHUNK);
      for (let i = 0; i < count; i++) this.queue.push(`1${id}:${i}:${count}:` + text.slice(i * CHUNK, (i + 1) * CHUNK));
    }
    this.flush();
  }

  private flush() {
    const channel = this.channel;
    if (!channel || channel.readyState !== 'open') return;
    while (this.queue.length && channel.bufferedAmount < MAX_BUFFERED) channel.send(this.queue.shift()!);
  }

  private receive(raw: string) {
    let text: string | undefined;
    if (raw[0] === '0') text = raw.slice(1);
    else {
      const match = /^1([^:]+):(\d+):(\d+):/.exec(raw);
      if (!match) return;
      const [head, id, index, count] = match;
      const entry = this.pending.get(id) ?? { parts: new Array(Number(count)), got: 0 };
      if (entry.parts[Number(index)] === undefined) entry.got++;
      entry.parts[Number(index)] = raw.slice(head.length);
      this.pending.set(id, entry);
      if (entry.got < entry.parts.length) return;
      this.pending.delete(id); text = entry.parts.join('');
    }
    try { this.onmessage(JSON.parse(text)); } catch (cause) { console.warn('bad message', cause); }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try { this.channel?.close(); this.pc.close(); } catch { /* already closed */ }
    this.onclose();
  }
}
