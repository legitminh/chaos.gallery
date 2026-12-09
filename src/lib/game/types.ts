/** Everything the players share. The host owns it; peers hold a replica so anyone can take over. */

import type { Language, WordTag } from './words';

export type GameType = 'sequential' | 'words';
export const GAME_TYPES: { id: GameType; label: string }[] = [{ id: 'sequential', label: 'sequential' }, { id: 'words', label: 'guess the word' }];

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
  /** Canvas size in pixels, for every mode. */
  canvasWidth: number;
  canvasHeight: number;
  /** Guess the word: words offered to the artist each turn. */
  wordChoices: number;
  chooseSeconds: number;
  drawSeconds: number;
  /** Whether guessers see how many characters the word has. */
  showLength: boolean;
  /** Characters revealed by time t: floor(t / drawSeconds × slope × length). */
  revealSlope: number;
  wordTags: WordTag[];
  language: Language;
}

export const DEFAULT_SETTINGS: Settings = {
  type: 'sequential', rounds: 1, perPlayer: true, textSeconds: 60, sketchSeconds: 120,
  voteArt: true, voteArtSeconds: 22.5, votePrompt: true, votePromptSeconds: 22.5,
  canvasWidth: 4096, canvasHeight: 3072,
  wordChoices: 3, chooseSeconds: 15, drawSeconds: 80, showLength: true, revealSlope: 0, wordTags: ['noun', 'verb', 'adj'], language: 'en'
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
  | { name: 'results'; winners: Partial<Record<VoteCategory, Winner[]>> }
  /** Guess the word: the artist picks a word (sent to them alone). */
  | { name: 'choose'; turn: number; total: number; artist: string; deadline: number }
  | { name: 'draw'; turn: number; total: number; artist: string; start: number; deadline: number; hint: Hint }
  | { name: 'turnEnd'; turn: number; total: number; artist: string; word: string; deadline: number }
  | { name: 'standings' };

/** What guessers know of the word: its length (when shown) and the revealed characters by position. */
export interface Hint { length?: number; shown: [number, string][] }

/** A guess-the-word chat line. `inner` lines are only for the artist and players who already guessed. */
export interface ChatLine {
  id: number;
  from: string;
  name: string;
  text: string;
  kind: 'chat' | 'correct' | 'close' | 'system';
  inner?: boolean;
}

/** A finished guess-the-word drawing. */
export interface Drawing { turn: number; word: string; author: string; authorName: string; image?: string }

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
  /** Guess the word: total points, and who guessed this turn (id → points earned). */
  scores?: Record<string, number>;
  guessed?: Record<string, number>;
}

export type PeerMessage =
  | { t: 'hello'; name: string; avatar?: string }
  | { t: 'profile'; name: string; avatar?: string }
  | { t: 'submit'; round: number; entry: Entry }
  | { t: 'vote'; category: VoteCategory; key: string }
  | { t: 'choose'; turn: number; index: number }
  | { t: 'guess'; text: string }
  /** The artist's live canvas (downscaled), and the full drawing when the turn ends. */
  | { t: 'frame'; turn: number; image: string }
  | { t: 'drawing'; turn: number; image?: string };

export type HostMessage =
  /** `now` is the host's clock at send time; peers use it to convert deadlines to their own clock. */
  | { t: 'state'; state: Shared; now: number }
  | { t: 'entry'; stream: number; round: number; entry: Entry }
  | { t: 'streams'; streams: (Entry | null)[][] }
  /** Avatars travel apart from state so they are sent once, not with every update. */
  | { t: 'avatars'; avatars: Record<string, string> }
  | { t: 'kick'; reason: string }
  /** Sent to the artist alone. */
  | { t: 'choices'; turn: number; words: string[] }
  | { t: 'word'; turn: number; word: string }
  | { t: 'frame'; turn: number; image: string }
  | { t: 'chat'; line: ChatLine }
  /** Adds drawings to the gallery; `reset` starts a new game's gallery (and chat). */
  | { t: 'gallery'; drawings: Drawing[]; reset?: boolean };

export const entryKey = (stream: number, round: number) => `${stream}:${round}`;
export const parseKey = (key: string) => key.split(':').map(Number) as [number, number];
