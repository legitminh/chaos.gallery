import { VisualEditor, type RGBAImage } from 'visual.editor';

/** Canvas size limits (the host picks within them). */
export const MIN_SIDE = 64, MAX_SIDE = 8192;
/** Largest drawing a peer accepts, as a data URL. */
export const MAX_IMAGE = 16_000_000;
export const clampSide = (value: number, fallback: number) => Number.isFinite(value) ? Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value))) : fallback;

/** A fresh sketch: white paper under a transparent ink layer, so the eraser reveals paper. */
export function newSketch(width = 4096, height = 3072) {
  width = clampSide(width, 4096); height = clampSide(height, 3072);
  const paper = new Uint8ClampedArray(width * height * 4).fill(255);
  const editor = VisualEditor.fromImages('sketch', width, height, [
    { name: 'paper', visible: true, opacity: 1, image: { width, height, data: paper } },
    { name: 'ink', visible: true, opacity: 1 }
  ]);
  // There is no layer picker, so the paper is never active: brush, eraser, lasso and transform touch only the ink.
  editor.setActiveLayer(editor.layers.at(-1)!.id);
  // Brush sizes were tuned on a 960 px canvas; keep strokes the same share of the picture.
  const scale = Math.max(width, height * 4 / 3) / 960;
  editor.setState({ brushSize: Math.max(1, Math.round(6 * scale)), eraserSize: Math.max(1, Math.round(28 * scale)), color: '#202733' });
  return editor;
}

export function hasInk(editor: VisualEditor) {
  const ink = editor.layers.at(-1);
  const image = ink ? editor.layerPixels(ink) : undefined;
  if (!image) return false;
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i]) return true;
  return false;
}

export function imageToCanvas(image: RGBAImage) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0);
  return canvas;
}

/** The sketch as a small data URL (WebP where supported). */
export function sketchDataUrl(editor: VisualEditor) {
  const canvas = imageToCanvas(editor.flatten(undefined, '#ffffff'));
  const webp = canvas.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

/** A small preview of the sketch for live viewing (WebP where supported), at most `side` pixels wide or tall. */
export function sketchPreviewUrl(editor: VisualEditor, side = 1024) {
  const full = imageToCanvas(editor.flatten(undefined, '#ffffff'));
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
