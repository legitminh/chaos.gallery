/**
 * Brush slots: the colored circles on the drawing toolbar. Each slot is its own brush (color, type,
 * size, opacity), kept on this device so it is the same in every drawing.
 */

export interface BrushSlot { color: string; brush?: string; size?: number; opacity?: number }

export const MAX_BRUSH_SLOTS = 8;
export const DEFAULT_BRUSH_SLOTS = 4;
/** Ink, red, blue, green, then the rest of the default palette. */
const SLOT_COLORS = ['#202733', '#e03131', '#1c7ed6', '#2f9e44', '#f08c00', '#fcc419', '#7048e8', '#c2255c'];
const KEY = 'chaos:brush-slots';
const colorPattern = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

/** A slot count within 1…MAX_BRUSH_SLOTS (older lobbies without the setting get the default). */
export function brushSlotCount(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(MAX_BRUSH_SLOTS, Math.max(1, Math.round(value))) : DEFAULT_BRUSH_SLOTS;
}

const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : undefined;

/** Every slot (always MAX_BRUSH_SLOTS, so a host raising the count finds the earlier ones as they were) and the chosen one. */
export function loadBrushSlots(): { slots: BrushSlot[]; active: number } {
  let saved: { slots?: unknown[]; active?: unknown } = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* defaults */ }
  const slots = SLOT_COLORS.map((color, index): BrushSlot => {
    const item = (Array.isArray(saved.slots) ? saved.slots[index] : undefined) as Partial<BrushSlot> | undefined;
    if (!item || typeof item !== 'object') return { color };
    return {
      color: typeof item.color === 'string' && colorPattern.test(item.color) ? item.color.toLowerCase() : color,
      brush: typeof item.brush === 'string' ? item.brush : undefined, size: number(item.size), opacity: number(item.opacity)
    };
  });
  return { slots, active: Math.min(MAX_BRUSH_SLOTS - 1, Math.max(0, Math.round(number(saved.active) ?? 0))) };
}

export function saveBrushSlots(slots: BrushSlot[], active: number) {
  try { localStorage.setItem(KEY, JSON.stringify({ slots, active })); } catch { /* storage full or blocked: slots last this visit */ }
}
