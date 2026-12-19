/**
 * Werewolf: roles, the default role list and the rules that don't depend on the network. Roles are
 * dealt from the host's incremental list: with n players, the first n entries are in play (entry i is
 * the role added when player i + 1 joins), and players past the end of the list are villagers.
 */

export type RoleId = 'werewolf' | 'seer' | 'priest' | 'hunter' | 'villager';
export type Team = 'village' | 'wolves';

export interface Role {
  id: RoleId;
  label: string;
  team: Team;
  /** What the role does, for the (?) explanations. */
  about: string;
  /** The night action as a verb ("kill", "see", "protect"); none for roles that sleep through the night. */
  verb?: string;
  icon: string;
}

export const ROLES: Record<RoleId, Role> = {
  werewolf: { id: 'werewolf', label: 'werewolf', team: 'wolves', icon: '🐺', verb: 'kill',
    about: 'each night the werewolves pick someone to kill; the one most of them pick dies (a tie is decided at random). werewolves see each other and can talk at night. they win once they are as many as everyone else.' },
  seer: { id: 'seer', label: 'seer', team: 'village', icon: '🔮', verb: 'see',
    about: 'each night the seer picks one player and learns at once whether they are a werewolf. the pick is final for that night. what the seer sees only shows at night, so take notes.' },
  priest: { id: 'priest', label: 'priest', team: 'village', icon: '✝️', verb: 'protect',
    about: 'each night the priest blesses one player (themself included); if the werewolves pick that player, nobody dies. the priest can’t bless the same player two nights in a row.' },
  hunter: { id: 'hunter', label: 'hunter', team: 'village', icon: '🏹',
    about: 'sleeps at night. when the hunter dies, by werewolves or by the village vote, they get a moment to shoot one player, who dies too.' },
  villager: { id: 'villager', label: 'villager', team: 'village', icon: '🧑‍🌾',
    about: 'no power at night. by day, talk, find the werewolves and vote them out. the village wins once every werewolf is dead.' }
};
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];
export const isRole = (value: unknown): value is RoleId => typeof value === 'string' && value in ROLES;

/** Entry i: the role added when the (i + 1)th player joins. */
export const DEFAULT_ROLE_LIST: RoleId[] = ['werewolf', 'seer', 'villager', 'villager', 'priest', 'werewolf', 'hunter', 'villager', 'villager', 'werewolf', 'villager', 'villager', 'werewolf', 'villager', 'villager', 'werewolf'];
export const MAX_ROLE_LIST = 40;

/** The roles in play for `players` players. */
export function rolesFor(list: RoleId[] | undefined, players: number): RoleId[] {
  const source = (list ?? DEFAULT_ROLE_LIST).filter(isRole);
  return Array.from({ length: Math.max(0, players) }, (_, i) => source[i] ?? 'villager');
}

/** Deal the roles to players at random. */
export function deal(ids: string[], list: RoleId[] | undefined): Record<string, RoleId> {
  const roles = rolesFor(list, ids.length);
  for (let i = roles.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [roles[i], roles[j]] = [roles[j], roles[i]]; }
  return Object.fromEntries(ids.map((id, i) => [id, roles[i]]));
}

/** Who has won, if anyone, given the living players' roles. */
export function winnerOf(living: RoleId[]): Team | undefined {
  const wolves = living.filter((role) => ROLES[role].team === 'wolves').length;
  if (!wolves) return 'village';
  if (wolves >= living.length - wolves) return 'wolves';
  return undefined;
}

/** The most-picked target; ties are broken at random. Empty when nobody picked. */
export function plurality(picks: Iterable<string>, breakTies: 'random' | 'none'): string {
  const counts = new Map<string, number>();
  for (const target of picks) if (target) counts.set(target, (counts.get(target) ?? 0) + 1);
  const best = Math.max(0, ...counts.values());
  if (!best) return '';
  const top = [...counts].filter(([, count]) => count === best).map(([target]) => target);
  if (top.length > 1 && breakTies === 'none') return '';
  return top[Math.floor(Math.random() * top.length)];
}

/** A short summary of the roles in play, e.g. "2 werewolves, 1 seer, 3 villagers". */
export function roleSummary(roles: RoleId[]) {
  const counts = new Map<RoleId, number>();
  for (const role of roles) counts.set(role, (counts.get(role) ?? 0) + 1);
  return ROLE_IDS.filter((id) => counts.has(id)).map((id) => `${counts.get(id)} ${id === 'werewolf' && counts.get(id)! > 1 ? 'werewolves' : ROLES[id].label + (counts.get(id)! > 1 ? 's' : '')}`).join(', ');
}

export const MAX_NOTE = 60;
/** How long a hunter has to shoot, and how long the news shows between night and day. */
export const HUNT_MS = 20_000;
export const NEWS_MS = 7000;

/** Each role in play once, in the roles' order, with how many players have it. */
export function roleCounts(roles: RoleId[]): [RoleId, number][] {
  const counts = new Map<RoleId, number>();
  for (const role of roles) counts.set(role, (counts.get(role) ?? 0) + 1);
  return ROLE_IDS.filter((id) => counts.has(id)).map((id) => [id, counts.get(id)!]);
}
