<script lang="ts">
  import { ExitButton } from '@legitminh/keyflow';
  import Control from '../sketch/Control.svelte';
  import RoleInventory from './RoleInventory.svelte';
  import { DEFAULT_ROLE_LIST, MAX_ROLE_LIST, ROLES, type RoleId } from '../game/werewolf';

  /**
   * The werewolf role list, an array editor with a toolbar: plain text until the host picks a tool (insert, edit,
   * remove), then the list takes that tool's buttons. A tool stays on until it is chosen again or "done".
   */
  type Tool = 'insert' | 'edit' | 'remove';
  let { list, host, players, set, tool = $bindable() }: { list: RoleId[]; host: boolean; players: number; set: (next: RoleId[]) => void; tool?: Tool } = $props();
  const TOOLS: Tool[] = ['insert', 'edit', 'remove'];
  const full = $derived(list.length >= MAX_ROLE_LIST);
  const HINTS: Record<Tool, string> = { insert: 'choose + to insert a role there', edit: 'choose a role to change it', remove: 'choose a role to remove it' };
  const hint = $derived(tool === 'insert' && full ? 'the list is full' : tool ? HINTS[tool] : '');
  const toggle = (next: Tool) => tool = tool === next ? undefined : next;
  const name = (role: RoleId) => `${ROLES[role].icon} ${ROLES[role].label}`;

  /** The inventory, opened for one insertion or edit. */
  let picking = $state<{ label: string; current?: RoleId; apply: (role: RoleId) => void }>(), inventory = $state(false);
  function pick(label: string, current: RoleId | undefined, apply: (role: RoleId) => void) { picking = { label, current, apply }; inventory = true; }
  const insertAt = (index: number) => pick(`insert at ${index + 1}`, undefined, (role) => { if (list.length < MAX_ROLE_LIST) set([...list.slice(0, index), role, ...list.slice(index)]); });
  const editAt = (index: number) => pick(`role ${index + 1}`, list[index], (role) => set(list.map((item, i) => i === index ? role : item)));
  const removeAt = (index: number) => set(list.filter((_, i) => i !== index));
</script>

<h3>role list</h3>
<p class="muted">each player who joins adds the next role on the list; players past the end are villagers. roles are dealt at random when the game starts.</p>
{#if host}
  <div class="row" role="toolbar" aria-label="role list tools">
    {#each TOOLS as name (name)}<Control onclick={() => toggle(name)} aria-pressed={tool === name}>{name}{tool === name ? ' ✓' : ''}</Control>{/each}
    <Control onclick={() => set([...DEFAULT_ROLE_LIST])}>reset</Control>
    {#if tool}<ExitButton label="done" on_close={() => tool = undefined} />{/if}
    <span class="muted" role="status">{hint ? `${hint} · ` : ''}{list.length} of {MAX_ROLE_LIST}</span>
  </div>
{/if}
<ol class="role-list" class:tooling={!!tool} aria-label="role list">
  {#each list as role, index (index)}
    <li class:active={index < players}>
      {#if tool === 'insert' && !full}<Control class="gap" onclick={() => insertAt(index)} aria-label={`insert a role at ${index + 1}`}><span aria-hidden="true">+</span></Control>{/if}
      <span class="slot-no muted" title={`added when player ${index + 1} joins`}>{index + 1}</span>
      {#if tool === 'edit'}<Control onclick={() => editAt(index)} aria-label={`change role ${index + 1}: ${ROLES[role].label}`}>{name(role)}</Control>
      {:else if tool === 'remove'}<Control onclick={() => removeAt(index)} aria-label={`remove role ${index + 1}: ${ROLES[role].label}`}>{name(role)} <span aria-hidden="true">✕</span></Control>
      {:else}<span class="role"><span aria-hidden="true">{ROLES[role].icon}</span> {ROLES[role].label}</span>{/if}
    </li>
  {:else}
    <li class="empty muted">empty: everyone is a villager.</li>
  {/each}
  {#if tool === 'insert' && !full}
    <li><Control class="gap" onclick={() => insertAt(list.length)} aria-label="add a role at the end"><span aria-hidden="true">+</span> at the end</Control></li>
  {/if}
</ol>

{#if picking}<RoleInventory bind:open={inventory} label={picking.label} current={picking.current} onpick={picking.apply} />{/if}

<style>
  .role-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--min-box) * 6), 1fr)); gap: 2px calc(var(--min-box) / 4); }
  .role-list li { display: flex; align-items: center; gap: .5ch; min-height: var(--min-box); padding: 0 6px; border-radius: 10px; opacity: .6; }
  .role-list li.active { opacity: 1; background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .role-list li.empty { grid-column: 1 / -1; opacity: 1; }
  .role-list li :global(button) { white-space: nowrap; }
  /* Keyflow wraps a button's keypath and label when tight; keep the + beside its keypath. */
  .role-list li :global(.gap .button) { flex-wrap: nowrap; }
  .role { white-space: nowrap; font-weight: 600; }
  .slot-no { min-width: 2.5ch; text-align: right; font-variant-numeric: tabular-nums; }
</style>
