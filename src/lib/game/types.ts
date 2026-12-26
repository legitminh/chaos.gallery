/** Everything the players share. The host owns it; peers hold a replica so anyone can take over. */

import type { Text } from '@legitminh/keyflow';
import type { Language, WordTag } from './words';
import type { PlaylistId } from './songs';
import type { ListSource } from './lists';
import { DEFAULT_ROLE_LIST, type RoleId, type Team } from './werewolf';
import type { Notice } from './notices';

export type GameType = 'sequential' | 'words' | 'songs' | 'werewolf';

/** Which kind each chain round is: text and sketch in turn, sketches after the first round, or text only. */
export type Pattern = 'alternate' | 'sketches' | 'texts';
/** Sketch rounds that build on the stream's last sketch: draw on top of it, or fill a blanked-out part of it. */
export type AddOn = 'off' | 'continue' | 'gap';
/** How round timers change over a game; `host` has no timer, the host ends each round. */
export type Speed = 'steady' | 'faster' | 'slower' | 'host';

export interface Settings {
  type: GameType;
  /** Rounds, or a multiplier of the player count when `perPlayer` is on. */
  rounds: number;
  perPlayer: boolean;
  textSeconds: number;
  sketchSeconds: number;
  voteArt: boolean;
  voteArtSeconds: number;
  votePrompt: boolean;
  votePromptSeconds: number;
  /** Canvas size in pixels, for every mode. */
  canvasWidth: number;
  canvasHeight: number;
  /** Guess the word: words offered to the artist each turn. */
  wordChoices: number;
  chooseSeconds: number;
  drawSeconds: number;
  /** Whether guessers see how many characters the word has. */
  showLength: boolean;
  /** Characters revealed by time t: floor(t / drawSeconds × slope × length). */
  revealSlope: number;
  wordTags: WordTag[];
  language: Language;
  /** Guess the song: the built-in playlist. */
  playlist: PlaylistId;
  /** Where answers come from: the built-in list, the host's custom list, or both. */
  listSource: ListSource;
  /** The host's custom lists, one entry per string. */
  customWords: string[];
  customSongs: string[];
  /** Chain modifiers (sequential games). */
  pattern: Pattern;
  firstKind: EntryKind;
  /** Show what came before for this many seconds only (0: the whole round). */
  peekSeconds: number;
  /** Strokes stay hidden while drawing. */
  blind: boolean;
  addOn: AddOn;
  /** Each sketch is the next frame: onion skin of the last one, played back as a flipbook. */
  animation: boolean;
  frameMs: number;
  /** The starter also writes the stream's last line. */
  bookend: boolean;
  /** The first round answers a question instead of a blank prompt. */
  icebreaker: boolean;
  /** Players per team sharing one canvas and one seat (1: everyone alone, 0: one team). */
  teamSize: number;
  speed: Speed;
  /** Test: one untimed free drawing that lasts until the host exits. */
  test: boolean;
  /** Only joinable with the code or link: "join random" skips the lobby. */
  privateLobby: boolean;
  /** Brush slots on every player's drawing toolbar, each its own color, type, size and opacity. */
  brushSlots: number;
  /** Werewolf: entry i is the role added when the (i + 1)th player joins; players past the end are villagers. */
  wolfRoles: RoleId[];
  /** Werewolf: how long each night (abilities) and each day (talk and vote) lasts. */
  nightSeconds: number;
  daySeconds: number;
}

export const DEFAULT_SETTINGS: Settings = {
  type: 'sequential', rounds: 1, perPlayer: true, textSeconds: 60, sketchSeconds: 120,
  voteArt: true, voteArtSeconds: 22.5, votePrompt: true, votePromptSeconds: 22.5,
  canvasWidth: 4096, canvasHeight: 3072,
  wordChoices: 3, chooseSeconds: 15, drawSeconds: 80, showLength: true, revealSlope: 0, wordTags: ['noun', 'verb', 'adj'], language: 'en',
  playlist: 'classical', listSource: 'bank', customWords: [], customSongs: [],
  pattern: 'alternate', firstKind: 'text', peekSeconds: 0, blind: false, addOn: 'off', animation: false, frameMs: 250,
  bookend: false, icebreaker: false, teamSize: 1, speed: 'steady', test: false, privateLobby: false, brushSlots: 4,
  wolfRoles: [...DEFAULT_ROLE_LIST], nightSeconds: 45, daySeconds: 150
};

/** Modifier values every preset starts from. */
const PLAIN: Partial<Settings> = { type: 'sequential', pattern: 'alternate', firstKind: 'text', peekSeconds: 0, blind: false, addOn: 'off', animation: false, bookend: false, icebreaker: false, teamSize: 1, test: false };

/** Game modes in the lobby: each is a set of settings the host can keep changing. */
/** `loose`: keys the preset sets but that may change without leaving it. */
export const GAME_TAGS = ['drawing', 'writing', 'guessing', 'music', 'social deduction'] as const;
export type GameTag = typeof GAME_TAGS[number];
export const GAME_TAG_LABELS: Record<GameTag, Text> = {
  drawing: { en: 'drawing', vi: 'vẽ', zh: '绘画', 'zh-Hant': '繪畫' }, writing: { en: 'writing', vi: 'viết', zh: '写作', 'zh-Hant': '寫作' },
  guessing: { en: 'guessing', vi: 'đoán', zh: '猜谜', 'zh-Hant': '猜謎' }, music: { en: 'music', vi: 'âm nhạc', zh: '音乐', 'zh-Hant': '音樂' },
  'social deduction': { en: 'social deduction', vi: 'suy luận xã hội', zh: '社交推理', 'zh-Hant': '社交推理' }
};
/** `tags`: kinds of game, for filtering the game menu; a game can be several. */
export interface Preset { id: string; label: Text; about: Text; tags: GameTag[]; patch: Partial<Settings>; loose?: (keyof Settings)[] }
export const PRESETS: Preset[] = [
  { id: 'sequential',
    label: { en: 'sequential', vi: 'nối tiếp', zh: '接力', 'zh-Hant': '接力' },
    about: { en: 'write a prompt, draw what you get, describe what you see, pass it on.', vi: 'viết một đề bài, vẽ thứ bạn nhận được, tả thứ bạn thấy, rồi chuyền tiếp.', zh: '写一个题目，画出你拿到的内容，描述你看到的画，再传下去。', 'zh-Hant': '寫一個題目，畫出你拿到的內容，描述你看到的畫，再傳下去。' },
    tags: ['drawing', 'writing'], patch: { ...PLAIN } },
  { id: 'memory',
    label: { en: 'from memory', vi: 'vẽ theo trí nhớ', zh: '凭记忆', 'zh-Hant': '憑記憶' },
    about: { en: 'see a drawing for a few seconds, then redraw it from memory.', vi: 'xem một bức vẽ trong vài giây, rồi vẽ lại theo trí nhớ.', zh: '看一幅画几秒钟，然后凭记忆重画。', 'zh-Hant': '看一幅畫幾秒鐘，然後憑記憶重畫。' },
    tags: ['drawing'], patch: { ...PLAIN, pattern: 'sketches', firstKind: 'sketch', peekSeconds: 6 } },
  { id: 'blind',
    label: { en: 'blindfold', vi: 'bịt mắt', zh: '蒙眼', 'zh-Hant': '矇眼' },
    about: { en: 'your strokes stay invisible until the reveal.', vi: 'nét vẽ của bạn bị ẩn cho đến lúc công bố.', zh: '你的笔画在揭晓前都看不见。', 'zh-Hant': '你的筆畫在揭曉前都看不見。' },
    tags: ['drawing', 'writing'], patch: { ...PLAIN, blind: true } },
  { id: 'pile',
    label: { en: 'pile on', vi: 'vẽ chồng', zh: '叠加', 'zh-Hant': '疊加' },
    about: { en: 'each player adds to the drawing they get. one picture grows down the chain.', vi: 'mỗi người vẽ thêm vào bức vẽ mình nhận được. một bức tranh lớn dần theo chuỗi.', zh: '每位玩家在拿到的画上继续添加。一幅画沿着链条越画越多。', 'zh-Hant': '每位玩家在拿到的畫上繼續添加。一幅畫沿著鏈條越畫越多。' },
    tags: ['drawing'], patch: { ...PLAIN, pattern: 'sketches', firstKind: 'sketch', addOn: 'continue' } },
  { id: 'gap',
    label: { en: 'fill the gap', vi: 'lấp chỗ trống', zh: '填空', 'zh-Hant': '填空' },
    about: { en: 'part of the drawing you get is blanked out. fill it in.', vi: 'một phần bức vẽ bạn nhận được bị xóa trắng. hãy vẽ vào chỗ đó.', zh: '你拿到的画有一部分被抹空了，把它补上。', 'zh-Hant': '你拿到的畫有一部分被抹空了，把它補上。' },
    tags: ['drawing'], patch: { ...PLAIN, pattern: 'sketches', firstKind: 'sketch', addOn: 'gap' } },
  { id: 'flipbook',
    label: { en: 'flipbook', vi: 'sách lật', zh: '翻页动画', 'zh-Hant': '翻頁動畫' },
    about: { en: 'each player draws the next frame over a faint copy of the last one. plays back as an animation.', vi: 'mỗi người vẽ khung hình tiếp theo lên trên bản mờ của khung trước. cuối cùng phát lại thành hoạt hình.', zh: '每位玩家在上一帧的淡色副本上画下一帧，最后播放成动画。', 'zh-Hant': '每位玩家在上一幀的淡色副本上畫下一幀，最後播放成動畫。' },
    tags: ['drawing'], patch: { ...PLAIN, pattern: 'sketches', firstKind: 'sketch', animation: true } },
  { id: 'story',
    label: { en: 'story', vi: 'truyện', zh: '故事', 'zh-Hant': '故事' },
    about: { en: 'no drawing: each player continues the line they get.', vi: 'không vẽ: mỗi người viết tiếp câu mình nhận được.', zh: '不画画：每位玩家接着写拿到的句子。', 'zh-Hant': '不畫畫：每位玩家接著寫拿到的句子。' },
    tags: ['writing'], patch: { ...PLAIN, pattern: 'texts' } },
  { id: 'masterpiece',
    label: { en: 'masterpiece', vi: 'kiệt tác', zh: '杰作', 'zh-Hant': '傑作' },
    about: { en: 'one long drawing each, no passing, then a gallery vote.', vi: 'mỗi người vẽ một bức thật lâu, không chuyền, rồi cả phòng bỏ phiếu.', zh: '每人画一幅长时间的作品，不传递，最后画廊投票。', 'zh-Hant': '每人畫一幅長時間的作品，不傳遞，最後畫廊投票。' },
    tags: ['drawing'], patch: { ...PLAIN, firstKind: 'sketch', rounds: 1, perPlayer: false, sketchSeconds: 600, voteArt: true }, loose: ['sketchSeconds', 'voteArt'] },
  { id: 'bookends',
    label: { en: 'bookends', vi: 'mở đầu và kết thúc', zh: '首尾呼应', 'zh-Hant': '首尾呼應' },
    about: { en: 'you write the first prompt of your stream and describe its final drawing.', vi: 'bạn viết đề bài đầu tiên của chuỗi mình và tả bức vẽ cuối cùng của nó.', zh: '你写下自己这条链的第一个题目，并描述它最后的画。', 'zh-Hant': '你寫下自己這條鏈的第一個題目，並描述它最後的畫。' },
    tags: ['drawing', 'writing'], patch: { ...PLAIN, bookend: true } },
  { id: 'icebreaker',
    label: { en: 'icebreaker', vi: 'làm quen', zh: '破冰', 'zh-Hant': '破冰' },
    about: { en: 'answer a question about yourself; your answer is the first prompt.', vi: 'trả lời một câu hỏi về bản thân; câu trả lời là đề bài đầu tiên.', zh: '回答一个关于你自己的问题；你的回答就是第一个题目。', 'zh-Hant': '回答一個關於你自己的問題；你的回答就是第一個題目。' },
    tags: ['drawing', 'writing'], patch: { ...PLAIN, icebreaker: true } },
  { id: 'tagteam',
    label: { en: 'tag team', vi: 'đồng đội', zh: '组队', 'zh-Hant': '組隊' },
    about: { en: 'pairs share one live canvas and one place in the chain.', vi: 'từng cặp dùng chung một khung vẽ trực tiếp và một chỗ trong chuỗi.', zh: '两人一组，共用一块实时画布和链条中的一个位置。', 'zh-Hant': '兩人一組，共用一塊即時畫布和鏈條中的一個位置。' },
    tags: ['drawing', 'writing'], patch: { ...PLAIN, teamSize: 2 } },
  { id: 'test',
    label: { en: 'test', vi: 'thử', zh: '试玩', 'zh-Hant': '試玩' },
    about: { en: 'free drawing with no timer, until the host exits. good for trying the tools.', vi: 'vẽ tự do không giới hạn thời gian, đến khi chủ phòng thoát. hợp để thử các công cụ.', zh: '不限时自由绘画，直到房主退出。适合试用工具。', 'zh-Hant': '不限時自由繪畫，直到房主退出。適合試用工具。' },
    tags: ['drawing'], patch: { ...PLAIN, firstKind: 'sketch', rounds: 1, perPlayer: false, speed: 'host', test: true } },
  { id: 'words',
    label: { en: 'guess the word', vi: 'đoán từ', zh: '你画我猜', 'zh-Hant': '你畫我猜' },
    about: { en: 'one player draws a secret word while everyone else guesses in chat.', vi: 'một người vẽ một từ bí mật, những người còn lại đoán trong khung trò chuyện.', zh: '一位玩家画一个秘密词语，其他人在聊天里猜。', 'zh-Hant': '一位玩家畫一個秘密詞語，其他人在聊天裡猜。' },
    tags: ['drawing', 'guessing'], patch: { type: 'words' } },
  { id: 'songs',
    label: { en: 'guess the song', vi: 'đoán bài hát', zh: '猜歌', 'zh-Hant': '猜歌' },
    about: { en: 'one player plays a secret song on a keyboard while everyone else listens and guesses in chat.', vi: 'một người chơi một bài hát bí mật trên bàn phím đàn, những người còn lại nghe và đoán trong khung trò chuyện.', zh: '一位玩家用键盘弹奏一首秘密歌曲，其他人边听边在聊天里猜。', 'zh-Hant': '一位玩家用鍵盤彈奏一首秘密歌曲，其他人邊聽邊在聊天裡猜。' },
    tags: ['music', 'guessing'], patch: { type: 'songs' } },
  { id: 'werewolf',
    label: { en: 'werewolf', vi: 'ma sói', zh: '狼人杀', 'zh-Hant': '狼人殺' },
    about: { en: 'social deduction: secret roles act at night, then the village talks and votes someone out by day. find the werewolves before they outnumber you.', vi: 'suy luận xã hội: các vai bí mật hành động vào ban đêm, rồi ban ngày dân làng bàn bạc và bỏ phiếu loại một người. hãy tìm ra ma sói trước khi chúng đông hơn bạn.', zh: '社交推理：秘密身份在夜里行动，白天村民讨论并投票放逐一人。在狼人数量超过你们之前找出他们。', 'zh-Hant': '社交推理：秘密身分在夜裡行動，白天村民討論並投票放逐一人。在狼人數量超過你們之前找出他們。' },
    tags: ['social deduction'], patch: { type: 'werewolf' } }
];

/** The preset the settings match, if any. */
export function presetOf(settings: Settings) {
  return PRESETS.find((preset) => Object.entries(preset.patch).every(([key, value]) => preset.loose?.includes(key as keyof Settings) || settings[key as keyof Settings] === value));
}

/** The settings for a preset, undoing what the current one changed beyond its modifiers. */
export function applyPreset(settings: Settings, preset: Preset): Partial<Settings> {
  const current = presetOf(settings), patch: Record<string, unknown> = {};
  // Settings the current preset changed beyond the modifiers go back to their defaults.
  for (const key of Object.keys(current?.patch ?? {}) as (keyof Settings)[]) if (!(key in PLAIN) && !(key in preset.patch)) patch[key] = DEFAULT_SETTINGS[key];
  return Object.assign(patch, preset.patch) as Partial<Settings>;
}

/** Avatars are kept apart (see the `avatars` message). */
export interface Player {
  id: string; name: string;
  /** Their connection dropped; they may still come back to their seat. */
  away?: boolean;
}

export type EntryKind = 'text' | 'sketch';
export interface Entry {
  kind: EntryKind;
  author: string;
  /** Kept so a stream still reads well after its author leaves. */
  authorName: string;
  text?: string;
  /** A data URL (WebP or PNG). */
  image?: string;
  skipped?: boolean;
  /** Tag team: everyone on the team that made it. */
  team?: string[];
  /** Icebreaker: the question the first line answers. */
  question?: string;
}

export type VoteCategory = 'art' | 'prompt';
export interface Winner { key: string; votes: number }

export type Phase =
  | { name: 'lobby' }
  /** `deadline` 0: no timer (the host ends the round). */
  | { name: 'round'; round: number; total: number; kind: EntryKind; start: number; deadline: number }
  | { name: 'reveal'; stream: number; step: number }
  | { name: 'vote'; category: VoteCategory; deadline: number }
  | { name: 'results'; winners: Partial<Record<VoteCategory, Winner[]>> }
  /** Guess the word: the artist picks a word (sent to them alone). */
  | { name: 'choose'; turn: number; total: number; artist: string; deadline: number }
  | { name: 'draw'; turn: number; total: number; artist: string; start: number; deadline: number; hint: Hint }
  | { name: 'turnEnd'; turn: number; total: number; artist: string; word: string; deadline: number }
  | { name: 'standings' }
  /** Werewolf: abilities at night, news at dawn, talk and vote by day, the vote's verdict, a dying hunter's shot. */
  | { name: 'night'; night: number; deadline: number }
  /** `died`: who died just now, so a hunter gets their shot. */
  | { name: 'dawn'; night: number; deadline: number; died?: string }
  | { name: 'day'; day: number; deadline: number }
  | { name: 'verdict'; day: number; deadline: number; died?: string }
  /** `next`: what follows the shot. */
  | { name: 'hunt'; hunter: string; next: 'day' | 'night'; round: number; deadline: number }
  | { name: 'wolfEnd'; winner: Team };

/** Werewolf: what everyone knows. Roles stay with the host and each player's own screen until a player dies. */
export interface WolfPublic {
  /** Dead players, in the order they died. */
  dead: string[];
  /** Roles of the dead (and of everyone once the game ends). */
  revealed: Record<string, RoleId>;
  /** Day votes: voter → target. */
  votes: Record<string, string>;
  /** Public notes: target → author → text. */
  notes: Record<string, Record<string, string>>;
  /** The latest announcement (who died, the vote's result). */
  news: Notice[];
}

/** What one werewolf player knows about themself. */
export interface WolfSelf {
  role: RoleId;
  /** Werewolves: the other werewolves. */
  allies: string[];
  /** This night's pick. */
  pick?: string;
  night?: number;
  /** Werewolves: every wolf's pick tonight. */
  wolfPicks: Record<string, string>;
  /** Seer: what each look showed (target → is a werewolf). */
  seen: Record<string, boolean>;
  /** Priest: last night's blessing, which can't be repeated. */
  lastBlessed?: string;
}

/** What guessers know of the word: its length (when shown) and the revealed characters by position. */
export interface Hint { length?: number; shown: [number, string][] }

/** A guess-the-word chat line. `inner` lines are only for the artist and players who already guessed. */
export interface ChatLine {
  id: number;
  from: string;
  name: string;
  text: string;
  kind: 'chat' | 'correct' | 'close' | 'system' | 'wolf' | 'ghost';
  /** System lines: the announcement, read in each player's language. */
  notice?: Notice;
  inner?: boolean;
}

/** A key the guess-the-song artist pressed (`on`) or released; `at` is ms on the artist's clock, `id` pairs a press with its release. */
export interface NoteEvent { id: number; midi: number; on: boolean; at: number; instrument?: string }

/** A finished guess-the-word drawing, or a guess-the-song performance (`notes`). */
export interface Drawing { turn: number; word: string; author: string; authorName: string; image?: string; notes?: NoteEvent[] }

export interface Shared {
  code: string;
  hostId: string;
  players: Player[];
  settings: Settings;
  phase: Phase;
  /** Player ids at game start, in seat order. */
  order: string[];
  /** Sequential games: the players at each seat (one each, or a tag team); streams[i] starts with seats[i]. */
  seats?: string[][];
  /** Icebreaker: the question for each seat's first round. */
  questions?: string[];
  /** The last round each player submitted for, so everyone can see who is done. */
  submitted: Record<string, number>;
  /** Votes for the current vote: voter id → entry key. */
  votes: Record<string, string>;
  /** Final tallies, kept for the results screen. */
  tallies: Partial<Record<VoteCategory, Record<string, number>>>;
  /** Guess the word: total points, and who guessed this turn (id → points earned). */
  scores?: Record<string, number>;
  guessed?: Record<string, number>;
  wolf?: WolfPublic;
}

export type PeerMessage =
  /** `wolf`: in a werewolf game, what this player knows of their role, so a new host can carry on. */
  | { t: 'hello'; name: string; avatar?: string; wolf?: { role: RoleId; pick?: string; night?: number; lastBlessed?: string } }
  | { t: 'profile'; name: string; avatar?: string }
  | { t: 'submit'; round: number; entry: Entry }
  | { t: 'vote'; category: VoteCategory; key: string }
  | { t: 'choose'; turn: number; index: number }
  | { t: 'guess'; text: string }
  /** The artist's live canvas (downscaled), and the full drawing when the turn ends. */
  | { t: 'frame'; turn: number; image: string }
  | { t: 'drawing'; turn: number; image?: string }
  /** Guess the song: the artist's keys, live. */
  | { t: 'note'; turn: number; note: NoteEvent }
  /** Tag team: changed canvas tiles, for teammates. */
  | { t: 'tiles'; round: number; data: string }
  /** A player who isn't the host suggests a game type (a preset id) in the lobby. */
  | { t: 'suggest'; preset: string }
  /** Werewolf: a night pick, a day vote ('' takes it back), a hunter's shot, a public note ('' removes it), a chat line. */
  | { t: 'act'; night: number; target: string }
  | { t: 'dayVote'; day: number; target: string }
  | { t: 'shoot'; target: string }
  | { t: 'annotate'; target: string; text: string }
  | { t: 'say'; text: string };

export type HostMessage =
  /** `now` is the host's clock at send time; peers use it to convert deadlines to their own clock. */
  | { t: 'state'; state: Shared; now: number }
  | { t: 'entry'; stream: number; round: number; entry: Entry }
  | { t: 'streams'; streams: (Entry | null)[][] }
  /** Avatars travel apart from state so they are sent once, not with every update. */
  | { t: 'avatars'; avatars: Record<string, string> }
  | { t: 'kick'; reason: string }
  /** Sent to the artist alone. */
  | { t: 'choices'; turn: number; words: string[] }
  | { t: 'word'; turn: number; word: string }
  | { t: 'frame'; turn: number; image: string }
  | { t: 'note'; turn: number; note: NoteEvent }
  | { t: 'chat'; line: ChatLine }
  /** Adds drawings to the gallery; `reset` starts a new game's gallery (and chat). */
  | { t: 'gallery'; drawings: Drawing[]; reset?: boolean }
  | { t: 'tiles'; round: number; from: string; data: string }
  /** Werewolf, to one player: their role (and fellow wolves), the wolves' picks, a look the seer took. */
  | { t: 'role'; role: RoleId; allies: string[]; lastBlessed?: string }
  | { t: 'wolfPicks'; night: number; picks: Record<string, string> }
  | { t: 'picked'; night: number; target: string }
  | { t: 'seen'; target: string; wolf: boolean };

export const entryKey = (stream: number, round: number) => `${stream}:${round}`;
export const parseKey = (key: string) => key.split(':').map(Number) as [number, number];
