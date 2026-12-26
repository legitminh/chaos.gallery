/** Keyflow's display preferences (language, theme, size, scrolling, shortcut labels, font), saved under the player data prefix. */
import { default_font_stack, detect_keypath_visible, detect_language, is_language, language, language_tags, keypath_visibility, lockstep_scrolling, min_box, playful_font_stack, set_text_font, set_theme_id, themes, type KeyflowOptions } from '@legitminh/keyflow';
import { onPlayerDataReplaced } from './storage';

const PREFIX = 'chaos-gallery:';
const read = (key: string) => { try { return localStorage.getItem(PREFIX + key); } catch { return null; } };

/**
 * Text fonts offered in settings. The default is Keyflow's bundled Playpen Sans, a playful face with Latin and
 * Vietnamese in both spellings; Chinese falls back to the system's font.
 */
export const FONTS = [
  { id: 'playful', label: 'playful', stack: playful_font_stack },
  { id: 'mono', label: 'mono', stack: default_font_stack },
  { id: 'sans', label: 'sans serif', stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` },
  { id: 'serif', label: 'serif', stack: `Georgia, "Times New Roman", serif` },
  { id: 'rounded', label: 'rounded', stack: `ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", system-ui, sans-serif` },
] as const;
const DEFAULT_FONT = FONTS[0].stack;

// Comic Sans was the default before Playpen Sans, and lacks Vietnamese: a saved choice of it moves to the default.
const COMIC_SANS = `"Comic Sans MS", "Comic Sans", "Comic Neue", cursive`;
const retireComicSans = () => { try { if (read('text_font') === COMIC_SANS) localStorage.setItem(PREFIX + 'text_font', DEFAULT_FONT); } catch { /* unavailable */ } };
retireComicSans();

export const KEYFLOW_OPTIONS = { storagePrefix: PREFIX, keypathVisible: 'auto', themeId: 'system', minBox: 40, lockstep: false, fonts: { text: DEFAULT_FONT } } satisfies KeyflowOptions;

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
  retireComicSans();
  void set_text_font(read('text_font') ?? DEFAULT_FONT);
  const saved = read('language');
  if (is_language(saved)) language.set(saved);
  else { language.current = detect_language(); document.documentElement.lang = language_tags[language.current]; }
});
