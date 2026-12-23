<script lang="ts">
  import { ExitButton } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import Overlay from './Overlay.svelte';
  import { ROLES, type RoleId } from '../game/werewolf';

  /** A (?) beside a werewolf role: opens what the role does. */
  let { role }: { role: RoleId } = $props();
  let open = $state(false);
  const info = $derived(ROLES[role]);
</script>

<Control class="help" onclick={() => open = true} aria-label={`what the ${info.label} does`} title={`what the ${info.label} does`}><span class="help-mark" aria-hidden="true">?</span></Control>

<Overlay bind:open label={info.label} detached>
  <h2><span aria-hidden="true">{info.icon}</span> {info.label}</h2>
  <p class="team">team: <strong>{info.team === 'wolves' ? 'werewolves' : 'village'}</strong></p>
  <p>{info.about}</p>
  <div class="row"><ExitButton on_close={() => open = false} /></div>
</Overlay>

<style>
  .help-mark { display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border-radius: 50%; border: 2px solid currentColor; font-weight: 800; font-size: .85em; line-height: 1; }
  .team { opacity: .75; }
</style>
