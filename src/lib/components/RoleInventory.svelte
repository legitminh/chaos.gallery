<script lang="ts">
  import { ExitButton, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Overlay from './Overlay.svelte';
  import RoleHelp from './RoleHelp.svelte';
  import { ROLES, ROLE_IDS, type RoleId } from '../game/werewolf';

  /**
   * The role inventory, an array selection: every role in a scrolling list, its (?) on the left.
   * Choosing one applies it and closes the page.
   */
  let { open = $bindable(false), label, current, onpick }: { open?: boolean; label: string; current?: RoleId; onpick: (role: RoleId) => void } = $props();
  function pick(role: RoleId) { open = false; onpick(role); }
  const t = $derived(localized({
    en: { roles: 'roles', wolves: 'werewolves', village: 'village', acts: '{verb}s at night' },
    vi: { roles: 'các vai', wolves: 'ma sói', village: 'dân làng', acts: '{verb} vào ban đêm' },
    zh: { roles: '身份', wolves: '狼人', village: '村民', acts: '夜里{verb}' },
    'zh-Hant': { roles: '身分', wolves: '狼人', village: '村民', acts: '夜裡{verb}' }
  }));
</script>

<Overlay bind:open {label} wide>
  <div class="toolbar"><ExitButton on_close={() => open = false} /><h2>{label}</h2></div>
  <ul class="inventory" aria-label={t.roles}>
    {#each ROLE_IDS as id (id)}
      {@const role = ROLES[id]}
      <li class:current={id === current}>
        <RoleHelp role={id} />
        <span class="choice">
          <Control onclick={() => pick(id)} aria-pressed={id === current}><span aria-hidden="true">{role.icon}</span> {say(role.label)}{id === current ? ' ✓' : ''}</Control>
          <span class="muted team">{role.team === 'wolves' ? t.wolves : t.village}{role.verb ? ` · ${say(t.acts, { verb: say(role.verb) })}` : ''}</span>
        </span>
      </li>
    {/each}
  </ul>
</Overlay>

<style>
  .toolbar h2 { margin: 0 0 0 .5ch; font-size: calc(var(--min-box) * .7); }
  .inventory { list-style: none; margin: calc(var(--min-box) / 4) 0 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--min-box) / 6); }
  .inventory li { display: flex; align-items: flex-start; gap: .6ch; padding: 2px 6px; border-radius: 10px; }
  .inventory li.current { background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .choice { display: flex; flex-direction: column; min-width: 0; }
  .team { font-size: .85em; padding-inline: .5ch; }
</style>
