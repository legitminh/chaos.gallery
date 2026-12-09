/** Everything the players share. The host owns it; peers hold a replica so anyone can take over. */

export type GameType = 'sequential';
export const GAME_TYPES: { id: GameType; label: string }[] = [{ id: 'sequential', label: 'sequential' }];

export interface Settings {
  type: GameType;
  /** Rounds, or a multiplier of the player count when `perPlayer` is on. */
  rounds: number;
  perPlayer: boolean;
  textSeconds: number;
  sketchSeconds: number;
  voteArt: boolean;
  voteArtSeconds: number;
  votePrompt: boolean;
  votePromptSeconds: number;
}

export const DEFAULT_SETTINGS: Settings = {
  type: 'sequential', rounds: 1, perPlayer: true, textSeconds: 60, sketchSeconds: 120,
  voteArt: true, voteArtSeconds: 22.5, votePrompt: true, votePromptSeconds: 22.5
};

/** Avatars are kept apart (see the `avatars` message). */
export interface Player { id: string; name: string }

export type EntryKind = 'text' | 'sketch';
export interface Entry {
  kind: EntryKind;
  author: string;
  /** Kept so a stream still reads well after its author leaves. */
  authorName: string;
  text?: string;
  /** A data URL (WebP or PNG). */
  image?: string;
  skipped?: boolean;
}

export type VoteCategory = 'art' | 'prompt';
export interface Winner { key: string; votes: number }

export type Phase =
  | { name: 'lobby' }
  | { name: 'round'; round: number; total: number; kind: EntryKind; deadline: number }
  | { name: 'reveal'; stream: number; step: number }
  | { name: 'vote'; category: VoteCategory; deadline: number }
  | { name: 'results'; winners: Partial<Record<VoteCategory, Winner[]>> };

export interface Shared {
  code: string;
  hostId: string;
  players: Player[];
  settings: Settings;
  phase: Phase;
  /** Player ids at game start, in seat order; streams[i] starts with order[i]'s prompt. */
  order: string[];
  /** The last round each player submitted for, so everyone can see who is done. */
  submitted: Record<string, number>;
  /** Votes for the current vote: voter id → entry key. */
  votes: Record<string, string>;
  /** Final tallies, kept for the results screen. */
  tallies: Partial<Record<VoteCategory, Record<string, number>>>;
}

export type PeerMessage =
  | { t: 'hello'; name: string; avatar?: string }
  | { t: 'profile'; name: string; avatar?: string }
  | { t: 'submit'; round: number; entry: Entry }
  | { t: 'vote'; category: VoteCategory; key: string };

export type HostMessage =
  /** `now` is the host's clock at send time; peers use it to convert deadlines to their own clock. */
  | { t: 'state'; state: Shared; now: number }
  | { t: 'entry'; stream: number; round: number; entry: Entry }
  | { t: 'streams'; streams: (Entry | null)[][] }
  /** Avatars travel apart from state so they are sent once, not with every update. */
  | { t: 'avatars'; avatars: Record<string, string> }
  | { t: 'kick'; reason: string };

export const entryKey = (stream: number, round: number) => `${stream}:${round}`;
export const parseKey = (key: string) => key.split(':').map(Number) as [number, number];
