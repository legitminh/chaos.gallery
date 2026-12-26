/**
 * Werewolf: roles, the default role list and the rules that don't depend on the network. Roles are
 * dealt from the host's incremental list: with n players, the first n entries are in play (entry i is
 * the role added when player i + 1 joins), and players past the end of the list are villagers.
 */
import { say, type Text } from '@legitminh/keyflow';

export type RoleId = 'werewolf' | 'seer' | 'priest' | 'hunter' | 'villager';
export type Team = 'village' | 'wolves';

export interface Role {
  id: RoleId;
  label: Text;
  /** More than one: "werewolves". */
  plural: Text;
  team: Team;
  /** What the role does, for the (?) explanations. */
  about: Text;
  /** The night action as a verb ("kill", "see", "protect"); none for roles that sleep through the night. */
  verb?: Text;
  icon: string;
}

export const ROLES: Record<RoleId, Role> = {
  werewolf: { id: 'werewolf', team: 'wolves', icon: '🐺',
    label: { en: 'werewolf', vi: 'ma sói', zh: '狼人', 'zh-Hant': '狼人' }, plural: { en: 'werewolves', vi: 'ma sói', zh: '狼人', 'zh-Hant': '狼人' },
    verb: { en: 'kill', vi: 'giết', zh: '杀', 'zh-Hant': '殺' },
    about: { en: 'each night the werewolves pick someone to kill; the one most of them pick dies (a tie is decided at random). werewolves see each other and can talk at night. they win once they are as many as everyone else.',
      vi: 'mỗi đêm, bầy sói chọn một người để giết; người được nhiều sói chọn nhất sẽ chết (nếu hòa thì chọn ngẫu nhiên). các ma sói nhìn thấy nhau và trò chuyện được vào ban đêm. sói thắng khi số sói bằng số người còn lại.',
      zh: '每晚狼人选择一人杀掉；被最多狼人选中的人死亡（平票时随机决定）。狼人能看到彼此，夜里可以交谈。当狼人数量与其他人一样多时，狼人获胜。',
      'zh-Hant': '每晚狼人選擇一人殺掉；被最多狼人選中的人死亡（平票時隨機決定）。狼人能看到彼此，夜裡可以交談。當狼人數量與其他人一樣多時，狼人獲勝。' } },
  seer: { id: 'seer', team: 'village', icon: '🔮',
    label: { en: 'seer', vi: 'tiên tri', zh: '预言家', 'zh-Hant': '預言家' }, plural: { en: 'seers', vi: 'tiên tri', zh: '预言家', 'zh-Hant': '預言家' },
    verb: { en: 'see', vi: 'soi', zh: '查验', 'zh-Hant': '查驗' },
    about: { en: 'each night the seer picks one player and learns at once whether they are a werewolf. the pick is final for that night. what the seer sees only shows at night, so take notes.',
      vi: 'mỗi đêm, tiên tri chọn một người chơi và biết ngay người đó có phải ma sói không. đã chọn thì không đổi được trong đêm đó. những gì tiên tri thấy chỉ hiện vào ban đêm, nên hãy ghi chú lại.',
      zh: '每晚预言家选择一名玩家，立即得知对方是不是狼人。当晚的选择不能更改。预言家看到的结果只在夜里显示，所以请记下来。',
      'zh-Hant': '每晚預言家選擇一名玩家，立即得知對方是不是狼人。當晚的選擇不能更改。預言家看到的結果只在夜裡顯示，所以請記下來。' } },
  priest: { id: 'priest', team: 'village', icon: '✝️',
    label: { en: 'priest', vi: 'linh mục', zh: '牧师', 'zh-Hant': '牧師' }, plural: { en: 'priests', vi: 'linh mục', zh: '牧师', 'zh-Hant': '牧師' },
    verb: { en: 'protect', vi: 'bảo vệ', zh: '保护', 'zh-Hant': '保護' },
    about: { en: 'each night the priest blesses one player (themself included); if the werewolves pick that player, nobody dies. the priest can’t bless the same player two nights in a row.',
      vi: 'mỗi đêm, linh mục ban phước cho một người chơi (kể cả chính mình); nếu bầy sói chọn người đó thì không ai chết. linh mục không được ban phước cho cùng một người hai đêm liền.',
      zh: '每晚牧师祝福一名玩家（可以是自己）；如果狼人选中了这名玩家，就没有人死亡。牧师不能连续两晚祝福同一名玩家。',
      'zh-Hant': '每晚牧師祝福一名玩家（可以是自己）；如果狼人選中了這名玩家，就沒有人死亡。牧師不能連續兩晚祝福同一名玩家。' } },
  hunter: { id: 'hunter', team: 'village', icon: '🏹',
    label: { en: 'hunter', vi: 'thợ săn', zh: '猎人', 'zh-Hant': '獵人' }, plural: { en: 'hunters', vi: 'thợ săn', zh: '猎人', 'zh-Hant': '獵人' },
    about: { en: 'sleeps at night. when the hunter dies, by werewolves or by the village vote, they get a moment to shoot one player, who dies too.',
      vi: 'ngủ vào ban đêm. khi thợ săn chết, do ma sói hay do dân làng bỏ phiếu, họ có một lúc để bắn một người chơi, và người đó cũng chết theo.',
      zh: '夜里睡觉。猎人死亡时，无论是被狼人杀死还是被村民投票出局，都有片刻时间开枪带走一名玩家。',
      'zh-Hant': '夜裡睡覺。獵人死亡時，無論是被狼人殺死還是被村民投票出局，都有片刻時間開槍帶走一名玩家。' } },
  villager: { id: 'villager', team: 'village', icon: '🧑‍🌾',
    label: { en: 'villager', vi: 'dân làng', zh: '村民', 'zh-Hant': '村民' }, plural: { en: 'villagers', vi: 'dân làng', zh: '村民', 'zh-Hant': '村民' },
    about: { en: 'no power at night. by day, talk, find the werewolves and vote them out. the village wins once every werewolf is dead.',
      vi: 'không có năng lực ban đêm. ban ngày, hãy trò chuyện, tìm ra ma sói và bỏ phiếu loại chúng. dân làng thắng khi mọi ma sói đều đã chết.',
      zh: '夜里没有能力。白天交谈、找出狼人并投票把他们放逐。所有狼人都死亡时，村民获胜。',
      'zh-Hant': '夜裡沒有能力。白天交談、找出狼人並投票把他們放逐。所有狼人都死亡時，村民獲勝。' } }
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
  return ROLE_IDS.filter((id) => counts.has(id)).map((id) => `${counts.get(id)} ${say(counts.get(id)! > 1 ? ROLES[id].plural : ROLES[id].label)}`).join(say({ en: ', ', zh: '、' }));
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
