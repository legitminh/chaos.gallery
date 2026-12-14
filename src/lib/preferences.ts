/** Keyflow's display preferences (theme, size, scrolling, shortcut labels), saved under the player data prefix. */
import { detect_keypath_visible, keypath_visibility, lockstep_scrolling, min_box, set_theme_id, themes, type KeyflowOptions } from '@legitminh/keyflow';
import { onPlayerDataReplaced } from './storage';

export const KEYFLOW_OPTIONS = { storagePrefix: 'chaos-gallery:', keypathVisible: 'auto', themeId: 'system', minBox: 40, lockstep: false } satisfies KeyflowOptions;

const read = (key: string) => { try { return localStorage.getItem(KEYFLOW_OPTIONS.storagePrefix + key); } catch { return null; } };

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
});
