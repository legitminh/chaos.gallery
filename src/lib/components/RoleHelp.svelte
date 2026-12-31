<script lang="ts">
  import { ExitButton, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Overlay from './Overlay.svelte';
  import { ROLES, type RoleId } from '../game/werewolf';

  /** A (?) beside a werewolf role: opens what the role does. */
  let { role }: { role: RoleId } = $props();
  let open = $state(false);
  const info = $derived(ROLES[role]);
  const t = $derived(localized({
    en: { what: 'what the {role} does', team: 'team', wolves: 'werewolves', village: 'village' },
    vi: { what: '{role} làm gì', team: 'phe', wolves: 'ma sói', village: 'dân làng' },
    zh: { what: '{role}的能力', team: '阵营', wolves: '狼人', village: '村民' },
    'zh-Hant': { what: '{role}的能力', team: '陣營', wolves: '狼人', village: '村民' }
  }));
  const label = $derived(say(info.label));
</script>

<Control class="help" onclick={() => open = true} aria-label={say(t.what, { role: label })} title={say(t.what, { role: label })}><span class="help-mark" aria-hidden="true">?</span></Control>

<Overlay bind:open {label} detached>
  <h2><span aria-hidden="true">{info.icon}</span> {label}</h2>
  <p class="team">{t.team}: <strong>{info.team === 'wolves' ? t.wolves : t.village}</strong></p>
  <p>{say(info.about)}</p>
  <div class="row"><ExitButton on_close={() => open = false} /></div>
</Overlay>

<style>
  .help-mark { display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border-radius: 50%; border: 2px solid currentColor; font-weight: 800; font-size: .85em; line-height: 1; }
  .team { opacity: .75; }
</style>
