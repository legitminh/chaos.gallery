/** Keyflow's display preferences (theme, size, scrolling, shortcut labels, font), saved under the player data prefix. */
import { default_font_stack, detect_keypath_visible, keypath_visibility, lockstep_scrolling, min_box, set_text_font, set_theme_id, themes, type KeyflowOptions } from '@legitminh/keyflow';
import { onPlayerDataReplaced } from './storage';

const PREFIX = 'chaos-gallery:';
const read = (key: string) => { try { return localStorage.getItem(PREFIX + key); } catch { return null; } };

/** Text fonts offered in settings. Comic Sans is not on every system, so its stack falls back to look-alikes. */
export const FONTS = [
  { id: 'comic', label: 'comic sans', stack: `"Comic Sans MS", "Comic Sans", "Comic Neue", "Chalkboard SE", "Chalkboard", cursive` },
  { id: 'mono', label: 'mono', stack: default_font_stack },
  { id: 'sans', label: 'sans serif', stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` },
  { id: 'serif', label: 'serif', stack: `Georgia, "Times New Roman", serif` },
  { id: 'rounded', label: 'rounded', stack: `ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", system-ui, sans-serif` },
] as const;
export type FontId = typeof FONTS[number]['id'];
export const DEFAULT_FONT: FontId = 'comic';
const FONT_KEY = 'text_font';
const savedFont = () => FONTS.find((font) => font.id === read(FONT_KEY)) ?? FONTS.find((font) => font.id === DEFAULT_FONT)!;

/** Keyflow does not save fonts, so the choice is kept here, with the other player data. */
export function setFont(id: FontId) {
  try { localStorage.setItem(PREFIX + FONT_KEY, id); } catch { /* unavailable */ }
  void set_text_font(FONTS.find((font) => font.id === id)!.stack);
}

export const KEYFLOW_OPTIONS = { storagePrefix: PREFIX, keypathVisible: 'auto', themeId: 'system', minBox: 40, lockstep: false, fonts: { text: savedFont().stack } } satisfies KeyflowOptions;

// Keyflow reads these once at startup; read them again when an account's preferences replace this browser's.
onPlayerDataReplaced(() => {
  const size = Number(read('min_box'));
  min_box.set(Number.isFinite(size) && size > 0 ? size : KEYFLOW_OPTIONS.minBox);
  const theme = read('theme_id'), id = theme === null ? KEYFLOW_OPTIONS.themeId : theme === 'system' ? 'system' : Number(theme);
  set_theme_id(id === 'system' || (Number.isInteger(id) && themes[id]) ? id : KEYFLOW_OPTIONS.themeId);
  const scroll = read('lockstep_scrolling');
  lockstep_scrolling.set(scroll === null ? KEYFLOW_OPTIONS.lockstep : scroll !== 'false');
  const keypath = read('keypath_visible');
  keypath_visibility.set(keypath === null ? detect_keypath_visible() : keypath !== 'false');
  void set_text_font(savedFont().stack);
});
