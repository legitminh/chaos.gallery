import { TILE, TileRecorder, parseColor, tileX, tileY, type ClipMask, type VisualEditor } from 'visual.editor';
import { finalImage } from '../game/images';

/** How far a pixel may be from the one clicked, per channel, and still belong to the area. */
const TOLERANCE = 32;
/** The fill runs this share of the canvas under the strokes around it, so their soft edges leave no halo. */
const SPREAD = 1 / 1400;
/** Mask values: the area itself, painted over, and the rim around it, painted under what is there. */
const AREA = 2, RIM = 1;

type Span = [x: number, y: number];

/** The connected pixels around (x, y) that look like it, as a mask over the whole picture. */
function matchArea(data: Uint8ClampedArray, width: number, height: number, x: number, y: number) {
  const mask = new Uint8Array(width * height), start = (y * width + x) * 4;
  const r = data[start], g = data[start + 1], b = data[start + 2];
  const matches = (index: number) => {
    const p = index * 4;
    return !mask[index] && Math.abs(data[p] - r) <= TOLERANCE && Math.abs(data[p + 1] - g) <= TOLERANCE && Math.abs(data[p + 2] - b) <= TOLERANCE;
  };
  const stack: Span[] = [[x, y]];
  while (stack.length) {
    const [sx, sy] = stack.pop()!, row = sy * width;
    if (!matches(row + sx)) continue;
    let left = sx, right = sx;
    while (left > 0 && matches(row + left - 1)) left--;
    while (right < width - 1 && matches(row + right + 1)) right++;
    mask.fill(AREA, row + left, row + right + 1);
    for (const ny of [sy - 1, sy + 1]) {
      if (ny < 0 || ny >= height) continue;
      // One seed per run of matching pixels in the next row.
      let open = false;
      for (let i = left; i <= right; i++) {
        const match = matches(ny * width + i);
        if (match && !open) stack.push([i, ny]);
        open = match;
      }
    }
  }
  return mask;
}

/** Add a rim of `radius` pixels in every direction (a box, one axis at a time). */
function grow(mask: Uint8Array, width: number, height: number, radius: number) {
  const pass = (count: number, length: number, at: (line: number, i: number) => number) => {
    const line = new Uint8Array(length);
    for (let n = 0; n < count; n++) {
      let until = -1;
      for (let i = 0; i < length; i++) { line[i] = mask[at(n, i)]; if (line[i]) until = i + radius; else if (i <= until) mask[at(n, i)] = RIM; }
      until = length;
      for (let i = length - 1; i >= 0; i--) { if (line[i]) until = i - radius; else if (i >= until) mask[at(n, i)] = RIM; }
    }
  };
  pass(height, width, (y, x) => y * width + x);
  pass(width, height, (x, y) => y * width + x);
}

/**
 * Bucket fill with the brush's color and opacity. The area is read from the finished picture (the drawing
 * underneath and teammates' strokes bound it too, and so do blindfolded strokes), kept inside a lasso
 * selection, and painted on the active layer as one undo step. False when there is nothing to fill.
 */
export function fillAt(editor: VisualEditor, px: number, py: number) {
  const { width, height } = editor, x = Math.floor(px), y = Math.floor(py), layer = editor.activeLayer;
  if (x < 0 || y < 0 || x >= width || y >= height || !layer?.raster || editor.busy) return false;
  const clip: ClipMask | undefined = editor.selection?.layerId === layer.id ? editor.selection.clip : undefined;
  const selected = (cx: number, cy: number) => {
    if (!clip) return 255;
    const { rect } = clip;
    return cx < rect.x || cy < rect.y || cx >= rect.x + rect.width || cy >= rect.y + rect.height ? 0 : clip.mask[(cy - rect.y) * rect.width + cx - rect.x];
  };
  if (!selected(x, y)) return false;

  const mask = matchArea(finalImage(editor).data, width, height, x, y);
  grow(mask, width, height, Math.max(1, Math.round(Math.max(width, height) * SPREAD)));

  const color = editor.resolveColor(editor.state.color), [r, g, b] = parseColor(color), surface = layer.raster;
  const opacity = editor.state.brushOpacity ?? editor.currentBrush.opacity;
  const recorder = new TileRecorder(surface), touched: number[] = [];
  for (const key of surface.keysIn({ x: 0, y: 0, width, height })) {
    const ox = tileX(key) * TILE, oy = tileY(key) * TILE, right = Math.min(width, ox + TILE), bottom = Math.min(height, oy + TILE);
    let tile: Uint8ClampedArray | undefined;
    for (let cy = oy; cy < bottom; cy++) for (let cx = ox; cx < right; cx++) {
      const part = mask[cy * width + cx];
      if (!part) continue;
      const alpha = opacity * selected(cx, cy) / 255;
      if (!alpha) continue;
      if (!tile) { recorder.capture(key); tile = surface.ensure(key); touched.push(key); }
      // Source-over in the area; destination-over in the rim, so strokes keep their edges.
      const p = ((cy - oy) * TILE + cx - ox) * 4, there = tile[p + 3] / 255;
      const ours = part === AREA ? alpha : alpha * (1 - there), theirs = part === AREA ? there * (1 - alpha) : there, out = ours + theirs;
      tile[p] = (r * ours + tile[p] * theirs) / out; tile[p + 1] = (g * ours + tile[p + 1] * theirs) / out; tile[p + 2] = (b * ours + tile[p + 2] * theirs) / out;
      tile[p + 3] = Math.round(out * 255);
    }
  }
  if (!touched.length) return false;
  surface.touch(touched);
  // The engine has no fill of its own: record it the way the engine records a stroke.
  if (!editor['record'](recorder.command('fill'), 'content')) return false;
  editor['useColor'](editor.state.color);
  return true;
}
