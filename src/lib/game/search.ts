/** Search for the app's collections: case, accents and word order don't matter. */

const UNDECOMPOSED: Record<string, string> = { đ: 'd', ð: 'd', ł: 'l', ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', ı: 'i' };
/** Text folded for matching: no case, no accents (`Truyện Kiều` → `truyen kieu`). */
export const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[đðłøæœßı]/g, (c) => UNDECOMPOSED[c]);
const words = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** A query word matches from the start of a word; scripts without spaces match anywhere. */
const hit = (word: string, field: string[], whole: string) => field.some((item) => item.startsWith(word)) || (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(word) && whole.includes(word));

/**
 * The items every query word matches, best first: all words in the first field (the title), then in a later one,
 * then spread across fields. The collection's own order holds within a rank and for an empty query.
 */
export function search<T>(items: readonly T[], query: string, fields: (item: T) => string[]): T[] {
  const terms = words(query);
  if (!terms.length) return [...items];
  return items.map((item, order) => {
    const texts = fields(item), split = texts.map(words), folded = texts.map(fold);
    const all = split.flat(), joined = folded.join(' ');
    if (!terms.every((term) => hit(term, all, joined))) return undefined;
    const field = split.findIndex((field, i) => terms.every((term) => hit(term, field, folded[i])));
    return { item, order, rank: field < 0 ? texts.length : field };
  }).filter((entry) => !!entry).sort((a, b) => a.rank - b.rank || a.order - b.order).map((entry) => entry.item);
}
