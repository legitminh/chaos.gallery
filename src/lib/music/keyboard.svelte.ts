/**
 * Guess the song: each player's keyboard and listening preferences (from nha.code's keyboard pane),
 * kept in this browser (and with the player's account when signed in). Nothing here is shared with the lobby.
 */
import { parseOctaveRange } from './notes';
import { instrumentById } from './audio/instruments';
import { onPlayerDataReplaced } from '../storage';

const KEY = 'chaos-gallery:keyboard';
export const SIDES = ['top', 'right', 'bottom', 'left'] as const;
export type Side = (typeof SIDES)[number];

export interface KeyboardPrefs {
  instrument: string;
  /** Octaves shown, as interval notation: [first, last). */
  range: string;
  /** Rows are octaves and columns notes, instead of the other way round. */
  transposed: boolean;
  /** Key labels and borders, in boxes (the labels shrink to fit small keys), as nha.code's box size. */
  keySize: number;
  /** Key border, in boxes. */
  keyBorder: number;
  /** Margins around the keyboard, in boxes. */
  margins: Record<Side, number>;
  /** Listening volume, 0–1. */
  volume: number;
}

export const DEFAULT_KEYBOARD: KeyboardPrefs = { instrument: 'grand-piano', range: '[2,6)', transposed: false, keySize: 1, keyBorder: 0.04, margins: { top: 0, right: 0, bottom: 0, left: 0 }, volume: 0.8 };
export const KEY_SIZE = { min: 0.5, max: 4, step: 0.1 };
export const KEY_BORDER_MAX = 0.5;
export const MARGIN_MAX = 10;

const clamp = (value: unknown, min: number, max: number, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function load(): KeyboardPrefs {
  let saved: Partial<KeyboardPrefs> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* unavailable */ }
  const d = DEFAULT_KEYBOARD;
  let range = d.range;
  try { if (typeof saved.range === 'string' && parseOctaveRange(saved.range).length) range = saved.range; } catch { /* keep default */ }
  const margins = { ...d.margins };
  for (const side of SIDES) margins[side] = clamp(saved.margins?.[side], 0, MARGIN_MAX, 0);
  return {
    instrument: instrumentById(saved.instrument).id, range,
    transposed: typeof saved.transposed === 'boolean' ? saved.transposed : d.transposed,
    keySize: clamp(saved.keySize, KEY_SIZE.min, KEY_SIZE.max, d.keySize),
    keyBorder: clamp(saved.keyBorder, 0, KEY_BORDER_MAX, d.keyBorder),
    margins, volume: clamp(saved.volume, 0, 1, d.volume)
  };
}

export const keyboard = $state<KeyboardPrefs>(typeof localStorage === 'undefined' ? structuredClone(DEFAULT_KEYBOARD) : load());
onPlayerDataReplaced(() => Object.assign(keyboard, load()));

export function setKeyboard(patch: Partial<KeyboardPrefs>) {
  Object.assign(keyboard, patch);
  try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(keyboard))); } catch { /* unavailable */ }
}
