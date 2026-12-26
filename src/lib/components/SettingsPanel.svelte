<script lang="ts">
  import { fonts, KeypathToggle, keypath_visibility, lockstep_scrolling, min_box, set_text_font, set_theme_id, state_theme, themes, type ThemeId } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Profile from './Profile.svelte';
  import Account from './Account.svelte';
  import { accountsEnabled } from '../account.svelte';
  import { FONTS } from '../preferences';

  /** Everything a player sets for themselves: name, avatar, sign-in and display. Shown on its own page and over the lobby. */
  const DEFAULT_BOX = 40;
  const scale = (factor: number) => min_box.set(Math.min(96, Math.max(20, Math.round(min_box.value * factor))));
  const themeIds: ThemeId[] = [...themes.map((_, index) => index), 'system'];
</script>

<h2>profile</h2>
<Profile />

{#if accountsEnabled}
  <h2>account</h2>
  <Account />
{/if}

<h2>theme</h2>
<div class="row">
  {#each themeIds as id (id)}
    <Control onclick={() => set_theme_id(id)} aria-pressed={state_theme.theme_id === id}>{id === 'system' ? 'system' : (themes[id].colorScheme ?? themes[id].name).toLowerCase()}{state_theme.theme_id === id ? ' ✓' : ''}</Control>
  {/each}
</div>

<h2>font</h2>
<div class="row">
  {#each FONTS as font (font.id)}
    <Control onclick={() => set_text_font(font.stack)} aria-pressed={fonts.text === font.stack}><span style:font-family={font.stack}>{font.label}</span>{fonts.text === font.stack ? ' ✓' : ''}</Control>
  {/each}
</div>

<h2>shortcut labels</h2>
<div class="row"><KeypathToggle shown_label="shown · hide" hidden_label="hidden · show" /> <span class="muted">{keypath_visibility.visible ? 'shown' : 'hidden'}</span></div>

<h2>size</h2>
<div class="row">
  <Control onclick={() => scale(0.75)}>× 0.75</Control>
  <span class="stream-label">{min_box.value} px</span>
  <Control onclick={() => scale(1.25)}>× 1.25</Control>
  <Control onclick={() => min_box.set(DEFAULT_BOX)}>reset size</Control>
</div>

<h2>scrolling</h2>
<div class="row">
  <Control onclick={() => lockstep_scrolling.set(false)} aria-pressed={!lockstep_scrolling.enabled}>native{!lockstep_scrolling.enabled ? ' ✓' : ''}</Control>
  <Control onclick={() => lockstep_scrolling.set(true)} aria-pressed={lockstep_scrolling.enabled}>by page{lockstep_scrolling.enabled ? ' ✓' : ''}</Control>
</div>
