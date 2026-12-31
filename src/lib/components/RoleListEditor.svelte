<script lang="ts">
  import { ExitButton, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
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
  const t = $derived(localized({
    en: { title: 'role list', about: 'each player who joins adds the next role on the list; players past the end are villagers. roles are dealt at random when the game starts.', tools: 'role list tools',
      names: { insert: 'insert', edit: 'edit', remove: 'remove' }, hints: { insert: 'choose + to insert a role there', edit: 'choose a role to change it', remove: 'choose a role to remove it' }, full: 'the list is full',
      reset: 'reset', done: 'done', count: '{n} of {max}', insertAt: 'insert at {n}', roleAt: 'role {n}', insertRole: 'insert a role at {n}', addedWhen: 'added when player {n} joins', change: 'change role {n}: {role}', removeRole: 'remove role {n}: {role}',
      empty: 'empty: everyone is a villager.', atEnd: 'at the end', addEnd: 'add a role at the end' },
    vi: { title: 'danh sách vai', about: 'mỗi người vào phòng thêm vai tiếp theo trong danh sách; người vượt quá danh sách là dân làng. vai được chia ngẫu nhiên khi ván bắt đầu.', tools: 'công cụ danh sách vai',
      names: { insert: 'chèn', edit: 'sửa', remove: 'gỡ' }, hints: { insert: 'chọn + để chèn một vai vào đó', edit: 'chọn một vai để đổi', remove: 'chọn một vai để gỡ' }, full: 'danh sách đã đầy',
      reset: 'đặt lại', done: 'xong', count: '{n} trên {max}', insertAt: 'chèn ở vị trí {n}', roleAt: 'vai {n}', insertRole: 'chèn một vai ở vị trí {n}', addedWhen: 'thêm khi người chơi thứ {n} vào', change: 'đổi vai {n}: {role}', removeRole: 'gỡ vai {n}: {role}',
      empty: 'trống: mọi người đều là dân làng.', atEnd: 'ở cuối', addEnd: 'thêm một vai ở cuối' },
    zh: { title: '身份列表', about: '每加入一名玩家，就加入列表中的下一个身份；超出列表的玩家是村民。游戏开始时随机发放身份。', tools: '身份列表工具',
      names: { insert: '插入', edit: '修改', remove: '删除' }, hints: { insert: '选择 + 在那里插入身份', edit: '选择一个身份来修改', remove: '选择一个身份来删除' }, full: '列表已满',
      reset: '重置', done: '完成', count: '{n} / {max}', insertAt: '插入到第 {n} 位', roleAt: '第 {n} 个身份', insertRole: '在第 {n} 位插入身份', addedWhen: '第 {n} 名玩家加入时添加', change: '修改第 {n} 个身份：{role}', removeRole: '删除第 {n} 个身份：{role}',
      empty: '空的：所有人都是村民。', atEnd: '在末尾', addEnd: '在末尾添加身份' },
    'zh-Hant': { title: '身分清單', about: '每加入一名玩家，就加入清單中的下一個身分；超出清單的玩家是村民。遊戲開始時隨機發放身分。', tools: '身分清單工具',
      names: { insert: '插入', edit: '修改', remove: '刪除' }, hints: { insert: '選擇 + 在那裡插入身分', edit: '選擇一個身分來修改', remove: '選擇一個身分來刪除' }, full: '清單已滿',
      reset: '重設', done: '完成', count: '{n} / {max}', insertAt: '插入到第 {n} 位', roleAt: '第 {n} 個身分', insertRole: '在第 {n} 位插入身分', addedWhen: '第 {n} 名玩家加入時新增', change: '修改第 {n} 個身分：{role}', removeRole: '刪除第 {n} 個身分：{role}',
      empty: '空的：所有人都是村民。', atEnd: '在末尾', addEnd: '在末尾新增身分' }
  }));
  const hint = $derived(tool === 'insert' && full ? t.full : tool ? t.hints[tool] : '');
  const toggle = (next: Tool) => tool = tool === next ? undefined : next;
  const name = (role: RoleId) => `${ROLES[role].icon} ${say(ROLES[role].label)}`;

  /** The inventory, opened for one insertion or edit. */
  let picking = $state<{ label: string; current?: RoleId; apply: (role: RoleId) => void }>(), inventory = $state(false);
  function pick(label: string, current: RoleId | undefined, apply: (role: RoleId) => void) { picking = { label, current, apply }; inventory = true; }
  const insertAt = (index: number) => pick(say(t.insertAt, { n: index + 1 }), undefined, (role) => { if (list.length < MAX_ROLE_LIST) set([...list.slice(0, index), role, ...list.slice(index)]); });
  const editAt = (index: number) => pick(say(t.roleAt, { n: index + 1 }), list[index], (role) => set(list.map((item, i) => i === index ? role : item)));
  const removeAt = (index: number) => set(list.filter((_, i) => i !== index));
</script>

<h3>{t.title}</h3>
<p class="muted">{t.about}</p>
{#if host}
  <div class="row" role="toolbar" aria-label={t.tools}>
    {#each TOOLS as name (name)}<Control onclick={() => toggle(name)} aria-pressed={tool === name}>{t.names[name]}{tool === name ? ' ✓' : ''}</Control>{/each}
    <Control onclick={() => set([...DEFAULT_ROLE_LIST])}>{t.reset}</Control>
    {#if tool}<ExitButton label={t.done} on_close={() => tool = undefined} />{/if}
    <span class="muted" role="status">{hint ? `${hint} · ` : ''}{say(t.count, { n: list.length, max: MAX_ROLE_LIST })}</span>
  </div>
{/if}
<ol class="role-list" class:tooling={!!tool} aria-label={t.title}>
  {#each list as role, index (index)}
    <li class:active={index < players}>
      {#if tool === 'insert' && !full}<Control class="gap" onclick={() => insertAt(index)} aria-label={say(t.insertRole, { n: index + 1 })}><span aria-hidden="true">+</span></Control>{/if}
      <span class="slot-no muted" title={say(t.addedWhen, { n: index + 1 })}>{index + 1}</span>
      {#if tool === 'edit'}<Control onclick={() => editAt(index)} aria-label={say(t.change, { n: index + 1, role: say(ROLES[role].label) })}>{name(role)}</Control>
      {:else if tool === 'remove'}<Control onclick={() => removeAt(index)} aria-label={say(t.removeRole, { n: index + 1, role: say(ROLES[role].label) })}>{name(role)} <span aria-hidden="true">✕</span></Control>
      {:else}<span class="role"><span aria-hidden="true">{ROLES[role].icon}</span> {say(ROLES[role].label)}</span>{/if}
    </li>
  {:else}
    <li class="empty muted">{t.empty}</li>
  {/each}
  {#if tool === 'insert' && !full}
    <li><Control class="gap" onclick={() => insertAt(list.length)} aria-label={t.addEnd}><span aria-hidden="true">+</span> {t.atEnd}</Control></li>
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
