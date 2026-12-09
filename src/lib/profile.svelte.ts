/** The local player's name and avatar, saved in this browser. */

const KEY = 'chaos-library:profile';
const AVATAR_SIZE = 96;

function load(): { name: string; avatar?: string } {
  try { const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (saved && typeof saved.name === 'string') return saved; } catch { /* unavailable */ }
  return { name: '' };
}

export const profile = $state(load());

export function saveProfile() {
  try { localStorage.setItem(KEY, JSON.stringify({ name: profile.name, avatar: profile.avatar })); } catch { /* unavailable */ }
}

export const displayName = (name: string) => name.trim().slice(0, 24) || 'anonymous';

/** Center-crop and shrink an image to a small square so it is cheap to send to every player. */
export async function avatarFromFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  const webp = canvas.toDataURL('image/webp', 0.85);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
}

/** A stable colour per player for avatar fallbacks. */
export function playerHue(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}
