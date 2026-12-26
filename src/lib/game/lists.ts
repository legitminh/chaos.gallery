/**
 * What guessers guess in the turn-based modes: the built-in list (word bank or playlist), the host's
 * custom list, or both. Custom lists are plain strings, one per entry, and travel with the settings.
 */
import type { Text } from '@legitminh/keyflow';
import type { Settings } from './types';
import { normalize, wordsFor } from './words';
import { cleanTitle, playlistOf } from './songs';

export const MAX_CUSTOM = 500;
export const MAX_ENTRY = 60;
export type ListSource = 'bank' | 'custom' | 'both';
export const LIST_SOURCES: { id: ListSource; label: Text }[] = [
  { id: 'bank', label: { en: 'built-in only', vi: 'chỉ danh sách có sẵn', zh: '只用内置', 'zh-Hant': '只用內建' } },
  { id: 'custom', label: { en: 'custom only', vi: 'chỉ danh sách riêng', zh: '只用自定义', 'zh-Hant': '只用自訂' } },
  { id: 'both', label: { en: 'built-in and custom', vi: 'có sẵn và riêng', zh: '内置和自定义', 'zh-Hant': '內建和自訂' } }
];

/** The turn-based guessing modes. */
export const isTurnGame = (settings: Pick<Settings, 'type'>) => settings.type === 'words' || settings.type === 'songs';

/** An entry as it is played: songs keep letters, digits and spaces only; words keep what was typed (spaces tidied). */
export function cleanEntry(type: Settings['type'], text: string) {
  const cleaned = type === 'songs' ? cleanTitle(text) : text.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return [...cleaned].slice(0, MAX_ENTRY).join('').trim();
}

/** Parse pasted or uploaded text: one entry per line, duplicates dropped. */
export function parseList(type: Settings['type'], text: string) {
  const seen = new Set<string>(), list: string[] = [];
  for (const raw of text.split(/[\n\r]+/)) {
    const entry = cleanEntry(type, raw), key = answerKey(type, entry);
    if (!entry || seen.has(key)) continue;
    seen.add(key); list.push(entry);
    if (list.length >= MAX_CUSTOM) break;
  }
  return list;
}

/** The host's custom list for the current mode. */
export const customList = (settings: Settings) => (settings.type === 'songs' ? settings.customSongs : settings.customWords) ?? [];

/** The built-in list for the current mode (word bank for the chosen language and tags, or the playlist). */
export function builtInList(settings: Settings) {
  return settings.type === 'songs' ? playlistOf(settings.playlist).songs.map((song) => song.title) : wordsFor(settings.language, settings.wordTags.length ? settings.wordTags : ['noun']);
}

/** Every answer the current settings can pick from. An empty custom list falls back to the built-in one. */
export function answersFor(settings: Settings) {
  const custom = customList(settings), source = settings.listSource ?? 'bank';
  if (source === 'custom' && custom.length) return [...custom];
  const all = builtInList(settings);
  if (source === 'both') { const keys = new Set(all.map((item) => answerKey(settings.type, item))); return [...all, ...custom.filter((item) => !keys.has(answerKey(settings.type, item)))]; }
  return [...all];
}

/** `count` different random answers, avoiding `used` when the list allows. */
export function pickAnswers(settings: Settings, count: number, used: Set<string>) {
  const all = answersFor(settings), fresh = all.filter((item) => !used.has(item));
  const pool = [...(fresh.length >= count ? fresh : all)], picked: string[] = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}

/** For comparing guesses. Songs also ignore special characters. */
export function answerKey(type: Settings['type'], text: string) {
  return type === 'songs' ? normalize(cleanTitle(text)) : normalize(text);
}

/** Save a list as a text file, one entry per line. */
export function downloadList(list: string[], name: string) {
  const url = URL.createObjectURL(new Blob([list.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'list'}.txt`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
