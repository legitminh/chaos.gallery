import { VisualEditor, type RGBAImage } from 'visual.editor';

export const SKETCH_WIDTH = 960, SKETCH_HEIGHT = 720;

/** A fresh sketch: white paper under a transparent ink layer, so the eraser reveals paper. */
export function newSketch() {
  const paper = new Uint8ClampedArray(SKETCH_WIDTH * SKETCH_HEIGHT * 4).fill(255);
  const editor = VisualEditor.fromImages('sketch', SKETCH_WIDTH, SKETCH_HEIGHT, [
    { name: 'paper', visible: true, opacity: 1, image: { width: SKETCH_WIDTH, height: SKETCH_HEIGHT, data: paper } },
    { name: 'ink', visible: true, opacity: 1 }
  ]);
  // There is no layer picker, so the paper is never active: brush, eraser, lasso and transform touch only the ink.
  editor.setActiveLayer(editor.layers.at(-1)!.id);
  editor.setState({ brushSize: 6, eraserSize: 28, color: '#202733' });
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

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = reject; image.src = src;
  });
}
