/** Export a finished stream as an animated GIF or a zip of PNG cards (one per step). */
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { zipSync } from 'fflate';
import { localized, say } from '@legitminh/keyflow';
import type { Entry } from './types';
import { questionText } from './questions';
import { loadImage } from './images';

const W = 960, H = 820, HEADER = 100;

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    // Chinese breaks between any two characters; other scripts between words.
    for (const word of paragraph.match(/[\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]+/g) ?? []) {
      const joined = /[\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]$/.test(line) || /^[\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(word);
      const next = line ? `${line}${joined ? '' : ' '}${word}` : word;
      if (context.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

async function card(entry: Entry, index: number, avatars: Record<string, string>, before?: Entry) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fffdf7'; context.fillRect(0, 0, W, H);
  // Header: step number, avatar, author.
  context.fillStyle = '#1f2430'; context.fillRect(0, 0, W, HEADER);
  const avatar = avatars[entry.author];
  if (avatar) {
    try {
      const image = await loadImage(avatar);
      context.save(); context.beginPath(); context.arc(70, HEADER / 2, 34, 0, Math.PI * 2); context.clip();
      context.drawImage(image, 36, HEADER / 2 - 34, 68, 68); context.restore();
    } catch { /* skip */ }
  }
  context.fillStyle = '#ffffff'; context.font = 'bold 34px system-ui, sans-serif'; context.textBaseline = 'middle';
  const t = localized({
    en: { drew: '{name} drew', answered: '{name} answered', wrote: '{name} wrote', continued: '{name} continued', guessed: '{name} guessed', nothing: '(nothing)' },
    vi: { drew: '{name} đã vẽ', answered: '{name} đã trả lời', wrote: '{name} đã viết', continued: '{name} viết tiếp', guessed: '{name} đã đoán', nothing: '(không có gì)' },
    zh: { drew: '{name} 画了', answered: '{name} 回答了', wrote: '{name} 写了', continued: '{name} 接着写', guessed: '{name} 猜了', nothing: '（空白）' },
    'zh-Hant': { drew: '{name} 畫了', answered: '{name} 回答了', wrote: '{name} 寫了', continued: '{name} 接著寫', guessed: '{name} 猜了', nothing: '（空白）' }
  });
  const verb = entry.kind === 'sketch' ? t.drew : !index ? (entry.question ? t.answered : t.wrote) : before?.kind === 'text' ? t.continued : t.guessed;
  context.fillText(`${index + 1}. ${say(verb, { name: entry.authorName })}`, avatar ? 120 : 36, HEADER / 2);
  if (entry.skipped) {
    context.fillStyle = '#888'; context.font = 'italic 40px system-ui, sans-serif'; context.textAlign = 'center';
    context.fillText(t.nothing, W / 2, HEADER + (H - HEADER) / 2);
  } else if (entry.kind === 'sketch' && entry.image) {
    const image = await loadImage(entry.image);
    const scale = Math.min(W / image.width, (H - HEADER) / image.height);
    context.drawImage(image, (W - image.width * scale) / 2, HEADER + (H - HEADER - image.height * scale) / 2, image.width * scale, image.height * scale);
  } else {
    context.fillStyle = '#1f2430'; context.font = 'bold 56px system-ui, sans-serif'; context.textAlign = 'center';
    if (entry.question) {
      context.fillStyle = '#6b7080'; context.font = 'italic 32px system-ui, sans-serif';
      wrap(context, questionText(entry.question), W - 120).slice(0, 2).forEach((line, i) => context.fillText(line, W / 2, HEADER + 60 + i * 40));
      context.fillStyle = '#1f2430'; context.font = 'bold 56px system-ui, sans-serif';
    }
    const lines = wrap(context, `“${entry.text ?? ''}”`, W - 120).slice(0, 8);
    const top = HEADER + (H - HEADER) / 2 - (lines.length - 1) * 34;
    lines.forEach((line, i) => context.fillText(line, W / 2, top + i * 68));
  }
  return canvas;
}

function download(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const fileName = (starter: string) => `chaos-gallery-${starter.replace(/[^\w-]+/g, '-').toLowerCase() || 'stream'}`;

export async function exportGif(entries: Entry[], avatars: Record<string, string>) {
  const gif = GIFEncoder();
  for (const [index, entry] of entries.entries()) {
    const canvas = await card(entry, index, avatars, entries[index - 1]);
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, W, H);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), W, H, { palette, delay: index === entries.length - 1 ? 5000 : 2500 });
    await new Promise((resolve) => setTimeout(resolve));
  }
  gif.finish();
  download(gif.bytes(), `${fileName(entries[0]?.authorName ?? '')}.gif`, 'image/gif');
}

export async function exportZip(entries: Entry[], avatars: Record<string, string>) {
  const files: Record<string, Uint8Array> = {};
  for (const [index, entry] of entries.entries()) {
    const canvas = await card(entry, index, avatars, entries[index - 1]);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'));
    files[`${String(index + 1).padStart(2, '0')}-${entry.authorName.replace(/[^\w-]+/g, '-')}.png`] = new Uint8Array(await blob.arrayBuffer());
  }
  download(zipSync(files, { level: 0 }), `${fileName(entries[0]?.authorName ?? '')}.zip`, 'application/zip');
}

/** A flipbook's drawings as a looping animated GIF (frames only, no cards). */
export async function exportAnimation(entries: Entry[], frameMs: number) {
  const frames = entries.filter((entry) => entry.kind === 'sketch' && entry.image);
  if (!frames.length) return;
  const gif = GIFEncoder(), width = W, height = Math.round(W * 3 / 4);
  for (const entry of frames) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!, image = await loadImage(entry.image!);
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height);
    const scale = Math.min(width / image.width, height / image.height);
    context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
    const { data } = context.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: Math.max(20, frameMs), repeat: 0 });
    await new Promise((resolve) => setTimeout(resolve));
  }
  gif.finish();
  download(gif.bytes(), `${fileName(entries[0]?.authorName ?? '')}-flipbook.gif`, 'image/gif');
}
