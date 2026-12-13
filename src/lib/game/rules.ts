import type { EntryKind, Settings } from './types';
import { isTurnGame } from './lists';

/** Players per seat: 1 alone, 0 everyone together. */
export function teamsOf(ids: string[], size: number): string[][] {
  if (!ids.length) return [];
  const per = size <= 0 ? ids.length : Math.max(1, Math.floor(size));
  const teams: string[][] = [];
  for (let i = 0; i < ids.length; i += per) teams.push(ids.slice(i, i + per));
  // A lone player left over joins the last team rather than playing a team game alone.
  if (per > 1 && teams.length > 1 && teams.at(-1)!.length === 1) teams.at(-2)!.push(...teams.pop()!);
  return teams;
}

/** Seats for `players` players (teams count once). */
export const seatCount = (settings: Settings, players: number) => isTurnGame(settings) ? Math.max(1, players) : Math.max(1, teamsOf(Array.from({ length: players }, (_, i) => String(i)), settings.teamSize).length);

/** The kind of round `round` would be without bookends. */
function patternKind(settings: Settings, round: number): EntryKind {
  if (settings.pattern === 'texts') return 'text';
  if (settings.pattern === 'sketches') return round === 0 ? settings.firstKind : 'sketch';
  const first = settings.firstKind === 'sketch' ? 1 : 0;
  return (round + first) % 2 === 0 ? 'text' : 'sketch';
}

/** Rounds actually played for `players` players. Bookends end on a written line, so they may add one. */
export function totalRounds(settings: Settings, players: number) {
  const seats = isTurnGame(settings) ? Math.max(1, players) : seatCount(settings, players);
  let total = Math.max(1, Math.floor(settings.perPlayer ? settings.rounds * seats : settings.rounds));
  if (!isTurnGame(settings) && settings.bookend) {
    total = Math.max(2, total);
    if (settings.pattern === 'alternate' && patternKind(settings, total - 1) !== 'text') total++;
  }
  return total;
}

export function roundKind(settings: Settings, round: number, total: number): EntryKind {
  if (settings.bookend && round === total - 1 && total > 1) return 'text';
  return patternKind(settings, round);
}

/** The stream seat `seat` works on in `round`: each round passes every stream one seat along. With bookends, the last round goes home. */
export function streamFor(seat: number, round: number, seats: number, settings?: Settings, total?: number) {
  if (settings?.bookend && total !== undefined && round === total - 1 && total > 1) return seat;
  return ((seat - round) % seats + seats) % seats;
}

/** The seat that works on `stream` in `round`. */
export function seatFor(stream: number, round: number, seats: number, settings?: Settings, total?: number) {
  if (settings?.bookend && total !== undefined && round === total - 1 && total > 1) return stream;
  return (stream + round) % seats;
}

/** Seconds for a round: shrinking from 1.5× to 0.5× (faster), the reverse (slower), or steady. */
export function roundSeconds(settings: Settings, kind: EntryKind, round = 0, total = 1) {
  const base = kind === 'text' ? settings.textSeconds : settings.sketchSeconds;
  const t = total > 1 ? round / (total - 1) : 0;
  const factor = settings.speed === 'faster' ? 1.5 - t : settings.speed === 'slower' ? 0.5 + t : 1;
  return Math.max(5, Math.round(base * factor));
}

/** The kind label of the rounds, for the lobby. */
export function patternLabel(settings: Settings) {
  if (settings.pattern === 'texts') return 'text only';
  if (settings.pattern === 'sketches') return settings.firstKind === 'text' ? 'text, then sketches' : 'sketches only';
  return settings.firstKind === 'text' ? 'text, sketch, text…' : 'sketch, text, sketch…';
}

/** A small seeded random generator, so every teammate gets the same gap. */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => {
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Lobby codes: 5 base64url characters (~1 billion codes). */
export const CODE_PATTERN = /^[A-Za-z0-9_-]{5}$/;
