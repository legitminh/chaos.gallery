<script lang="ts">
  import { fonts, KeypathToggle, LanguageMenu, keypath_visibility, localized, lockstep_scrolling, min_box, set_text_font, set_theme_id, state_theme, themes, type ThemeId } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Profile from './Profile.svelte';
  import Account from './Account.svelte';
  import { accountsEnabled } from '../account.svelte';
  import { FONTS } from '../preferences';

  /** Everything a player sets for themselves: language, name, avatar, sign-in and display. Shown on its own page and over the lobby. */
  const DEFAULT_BOX = 40;
  const scale = (factor: number) => min_box.set(Math.min(96, Math.max(20, Math.round(min_box.value * factor))));
  const themeIds: ThemeId[] = [...themes.map((_, index) => index), 'system'];
  const t = $derived(localized({
    en: { language: 'language', profile: 'profile', account: 'account', theme: 'theme', light: 'light', dark: 'dark', system: 'system', font: 'font',
      fonts: { comic: 'comic sans', mono: 'mono', sans: 'sans serif', serif: 'serif', rounded: 'rounded' } as Record<string, string>,
      keypaths: 'shortcut labels', shownHide: 'shown · hide', hiddenShow: 'hidden · show', shown: 'shown', hidden: 'hidden',
      size: 'size', resetSize: 'reset size', scrolling: 'scrolling', native: 'native', byPage: 'by page' },
    vi: { language: 'ngôn ngữ', profile: 'hồ sơ', account: 'tài khoản', theme: 'giao diện', light: 'sáng', dark: 'tối', system: 'theo hệ thống', font: 'phông chữ',
      fonts: { comic: 'comic sans', mono: 'đơn cách', sans: 'không chân', serif: 'có chân', rounded: 'tròn' } as Record<string, string>,
      keypaths: 'nhãn phím tắt', shownHide: 'đang hiện · ẩn', hiddenShow: 'đang ẩn · hiện', shown: 'đang hiện', hidden: 'đang ẩn',
      size: 'cỡ', resetSize: 'đặt lại cỡ', scrolling: 'cuộn trang', native: 'mặc định', byPage: 'theo trang' },
    zh: { language: '语言', profile: '资料', account: '账户', theme: '主题', light: '浅色', dark: '深色', system: '跟随系统', font: '字体',
      fonts: { comic: 'comic sans', mono: '等宽', sans: '无衬线', serif: '衬线', rounded: '圆体' } as Record<string, string>,
      keypaths: '快捷键标签', shownHide: '已显示 · 隐藏', hiddenShow: '已隐藏 · 显示', shown: '已显示', hidden: '已隐藏',
      size: '大小', resetSize: '重置大小', scrolling: '滚动', native: '原生', byPage: '按页' },
    'zh-Hant': { language: '語言', profile: '資料', account: '帳戶', theme: '主題', light: '淺色', dark: '深色', system: '跟隨系統', font: '字型',
      fonts: { comic: 'comic sans', mono: '等寬', sans: '無襯線', serif: '襯線', rounded: '圓體' } as Record<string, string>,
      keypaths: '快捷鍵標籤', shownHide: '已顯示 · 隱藏', hiddenShow: '已隱藏 · 顯示', shown: '已顯示', hidden: '已隱藏',
      size: '大小', resetSize: '重設大小', scrolling: '捲動', native: '原生', byPage: '按頁' }
  }));
  const themeName = (id: ThemeId) => id === 'system' ? t.system : themes[id].colorScheme === 'dark' ? t.dark : themes[id].colorScheme === 'light' ? t.light : themes[id].name.toLowerCase();
</script>

<h2>{t.language}</h2>
<div class="row"><LanguageMenu /></div>

<h2>{t.profile}</h2>
<Profile />

{#if accountsEnabled}
  <h2>{t.account}</h2>
  <Account />
{/if}

<h2>{t.theme}</h2>
<div class="row">
  {#each themeIds as id (id)}
    <Control onclick={() => set_theme_id(id)} aria-pressed={state_theme.theme_id === id}>{themeName(id)}{state_theme.theme_id === id ? ' ✓' : ''}</Control>
  {/each}
</div>

<h2>{t.font}</h2>
<div class="row">
  {#each FONTS as font (font.id)}
    <Control onclick={() => set_text_font(font.stack)} aria-pressed={fonts.text === font.stack}><span style:font-family={font.stack}>{t.fonts[font.id] ?? font.label}</span>{fonts.text === font.stack ? ' ✓' : ''}</Control>
  {/each}
</div>

<h2>{t.keypaths}</h2>
<div class="row"><KeypathToggle shown_label={t.shownHide} hidden_label={t.hiddenShow} /> <span class="muted">{keypath_visibility.visible ? t.shown : t.hidden}</span></div>

<h2>{t.size}</h2>
<div class="row">
  <Control onclick={() => scale(0.75)}>× 0.75</Control>
  <span class="stream-label">{min_box.value} px</span>
  <Control onclick={() => scale(1.25)}>× 1.25</Control>
  <Control onclick={() => min_box.set(DEFAULT_BOX)}>{t.resetSize}</Control>
</div>

<h2>{t.scrolling}</h2>
<div class="row">
  <Control onclick={() => lockstep_scrolling.set(false)} aria-pressed={!lockstep_scrolling.enabled}>{t.native}{!lockstep_scrolling.enabled ? ' ✓' : ''}</Control>
  <Control onclick={() => lockstep_scrolling.set(true)} aria-pressed={lockstep_scrolling.enabled}>{t.byPage}{lockstep_scrolling.enabled ? ' ✓' : ''}</Control>
</div>
