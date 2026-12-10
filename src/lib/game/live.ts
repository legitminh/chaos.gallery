/**
 * Tag team: teammates share one canvas. Each player draws on their own layer and sends the tiles
 * that changed (deflated RGBA, base64) a few times a second; teammates write them into that
 * player's layer on their own canvas.
 */
import { deflateSync, inflateSync } from 'fflate';
import { TILE, type TiledSurface } from 'visual.editor';

const TILE_BYTES = TILE * TILE * 4;

function toBase64(bytes: Uint8Array) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
function fromBase64(text: string) {
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * The tiles of `surface` changed after version `since` (every tile when `since` is negative).
 * Layout per tile: key (float64), then 1 byte (1: pixels follow, 0: tile removed), then the pixels.
 */
export function encodeTiles(surface: TiledSurface, since: number): string | undefined {
  const keys = since < 0 ? [...new Set([...surface.tiles.keys(), ...surface.versions.keys()])] : [...surface.versions].filter(([, version]) => version > since).map(([key]) => key);
  if (!keys.length) return undefined;
  const parts: Uint8Array[] = [];
  let size = 0;
  for (const key of keys) {
    const tile = surface.tiles.get(key), head = new Uint8Array(9);
    new DataView(head.buffer).setFloat64(0, key); head[8] = tile ? 1 : 0;
    parts.push(head); size += 9;
    if (tile) { parts.push(new Uint8Array(tile.buffer, tile.byteOffset, TILE_BYTES)); size += TILE_BYTES; }
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { all.set(part, offset); offset += part.length; }
  return toBase64(deflateSync(all, { level: 1 }));
}

/** Write tiles from `encodeTiles` into a surface. */
export function applyTiles(surface: TiledSurface, data: string) {
  const bytes = inflateSync(fromBase64(data)), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  while (offset + 9 <= bytes.length) {
    const key = view.getFloat64(offset), present = bytes[offset + 8] === 1;
    offset += 9;
    if (!Number.isFinite(key)) return;
    if (present) {
      if (offset + TILE_BYTES > bytes.length) return;
      surface.put(key, new Uint8ClampedArray(bytes.slice(offset, offset + TILE_BYTES).buffer));
      offset += TILE_BYTES;
    } else surface.put(key, null);
  }
}
