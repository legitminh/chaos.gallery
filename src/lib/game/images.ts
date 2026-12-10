import { VisualEditor, type RGBAImage } from 'visual.editor';

/** Canvas size limits (the host picks within them). */
export const MIN_SIDE = 64, MAX_SIDE = 8192;
/** Largest drawing a peer accepts, as a data URL. */
export const MAX_IMAGE = 16_000_000;
export const clampSide = (value: number, fallback: number) => Number.isFinite(value) ? Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value))) : fallback;

export interface SketchOptions {
  /** A drawing to build on (pile on, fill the gap): kept in the picture, under the ink. */
  base?: RGBAImage;
  /** The last frame, shown faintly and left out of the picture (flipbook). */
  onion?: RGBAImage;
  /** Teammates' layers (tag team), named `peer:<id>`. */
  peers?: string[];
  /** Hide the strokes while drawing. */
  blind?: boolean;
}
const ONION_OPACITY = 0.28;

/** A fresh sketch: white paper under a transparent ink layer, so the eraser reveals paper. */
export function newSketch(width = 4096, height = 3072, options: SketchOptions = {}) {
  width = clampSide(width, 4096); height = clampSide(height, 3072);
  const paper = new Uint8ClampedArray(width * height * 4).fill(255);
  const editor = VisualEditor.fromImages('sketch', width, height, [
    { name: 'paper', visible: true, opacity: 1, image: { width, height, data: paper } },
    ...(options.base ? [{ name: 'base', visible: true, opacity: 1, image: options.base }] : []),
    ...(options.onion ? [{ name: 'onion', visible: true, opacity: ONION_OPACITY, image: options.onion }] : []),
    // Blind strokes are on a see-through layer: a hidden layer would refuse them.
    ...(options.peers ?? []).map((id) => ({ name: `peer:${id}`, visible: true, opacity: options.blind ? 0 : 1 })),
    { name: 'ink', visible: true, opacity: options.blind ? 0 : 1 }
  ]);
  // There is no layer picker, so the paper is never active: brush, eraser, lasso and transform touch only the ink.
  editor.setActiveLayer(editor.layers.at(-1)!.id);
  // Brush sizes were tuned on a 960 px canvas; keep strokes the same share of the picture.
  const scale = Math.max(width, height * 4 / 3) / 960;
  editor.setState({ brushSize: Math.max(1, Math.round(6 * scale)), eraserSize: Math.max(1, Math.round(28 * scale)), color: '#202733' });
  return editor;
}

/** Layers that hold strokes: ours (the top one) and teammates'. */
const strokeLayers = (editor: VisualEditor) => editor.layers.filter((layer, index, all) => index === all.length - 1 || layer.entry.name?.startsWith('peer:'));

export function hasInk(editor: VisualEditor) {
  for (const layer of strokeLayers(editor)) {
    for (const tile of layer.raster?.tiles.values() ?? []) for (let i = 3; i < tile.length; i += 4) if (tile[i]) return true;
  }
  return false;
}

/** A teammate's layer, by player id. */
export const peerLayer = (editor: VisualEditor, id: string) => editor.layers.find((layer) => layer.entry.name === `peer:${id}`);

/** The picture as it is kept: every stroke shown, the onion skin left out. */
export function finalImage(editor: VisualEditor) {
  const saved = editor.layers.map((layer) => layer.entry);
  for (const layer of editor.layers) layer.entry = layer.entry.name === 'onion' ? { ...layer.entry, visible: false } : { ...layer.entry, visible: true, opacity: 1 };
  try { return editor.flatten(undefined, '#ffffff'); }
  finally { editor.layers.forEach((layer, index) => { layer.entry = saved[index]; }); }
}

/** Decode a data URL to pixels at the given size (letterboxed on transparency). */
export async function decodeTo(src: string, width: number, height: number): Promise<RGBAImage> {
  const image = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d')!;
  const scale = Math.min(width / image.width, height / image.height);
  context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}

/** Blank out a random rectangle (a third to a half of each side), so the paper shows through. */
export function cutGap(image: RGBAImage, random: () => number) {
  const w = Math.round(image.width * (0.33 + random() * 0.17)), h = Math.round(image.height * (0.33 + random() * 0.17));
  const x0 = Math.round(random() * (image.width - w)), y0 = Math.round(random() * (image.height - h));
  for (let y = y0; y < y0 + h; y++) image.data.fill(0, (y * image.width + x0) * 4, (y * image.width + x0 + w) * 4);
  return image;
}

export function imageToCanvas(image: RGBAImage) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0);
  return canvas;
}

/** The sketch as a small data URL (WebP where supported). */
export function sketchDataUrl(editor: VisualEditor) {
  const canvas = imageToCanvas(finalImage(editor));
  const webp = canvas.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

/** A small preview of the sketch for live viewing (WebP where supported), at most `side` pixels wide or tall. */
export function sketchPreviewUrl(editor: VisualEditor, side = 1024) {
  const full = imageToCanvas(finalImage(editor));
  const scale = Math.min(1, side / Math.max(full.width, full.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(full.width * scale)); canvas.height = Math.max(1, Math.round(full.height * scale));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(full, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL('image/webp', 0.7);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = reject; image.src = src;
  });
}
