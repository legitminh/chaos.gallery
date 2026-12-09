import type { EntryKind, Settings } from './types';

/** Rounds actually played for `players` seats. */
export function totalRounds(settings: Settings, players: number) {
  const n = Math.max(1, players);
  return Math.max(1, Math.floor(settings.perPlayer ? settings.rounds * n : settings.rounds));
}

/** Rounds alternate, starting with a written prompt. */
export const roundKind = (round: number): EntryKind => round % 2 === 0 ? 'text' : 'sketch';

/** The stream seat `seat` works on in `round`: each round passes every stream one seat along. */
export const streamFor = (seat: number, round: number, seats: number) => ((seat - round) % seats + seats) % seats;

/** The seat that works on `stream` in `round`. */
export const seatFor = (stream: number, round: number, seats: number) => (stream + round) % seats;

export const roundSeconds = (settings: Settings, kind: EntryKind) => kind === 'text' ? settings.textSeconds : settings.sketchSeconds;

/** Lobby codes: 5 base64url characters (~1 billion codes). */
export const CODE_PATTERN = /^[A-Za-z0-9_-]{5}$/;
