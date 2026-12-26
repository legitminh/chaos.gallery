/**
 * Announcements the host makes to everyone (dawn news, the vote's result, chat lines such as "the word was …"). They travel as
 * an id and values, not text, so each player reads them in their own interface language.
 */
import { say, type Text } from '@legitminh/keyflow';
import { ROLES, type RoleId } from './werewolf';

const NOTICES = {
  hunterShot: { en: 'the hunter shot {name}. they were {role}.', vi: 'thợ săn đã bắn {name}. người đó là {role}.', zh: '猎人开枪打死了 {name}。他们是{role}。', 'zh-Hant': '獵人開槍打死了 {name}。他們是{role}。' },
  drawing: { en: '{name} is drawing.', vi: '{name} đang vẽ.', zh: '{name} 正在画。', 'zh-Hant': '{name} 正在畫。' },
  playing: { en: '{name} is playing.', vi: '{name} đang chơi đàn.', zh: '{name} 正在弹奏。', 'zh-Hant': '{name} 正在彈奏。' },
  guessedWord: { en: '{name} guessed the word!', vi: '{name} đã đoán ra từ!', zh: '{name} 猜中了词语！', 'zh-Hant': '{name} 猜中了詞語！' },
  guessedSong: { en: '{name} guessed the song!', vi: '{name} đã đoán ra bài hát!', zh: '{name} 猜中了歌曲！', 'zh-Hant': '{name} 猜中了歌曲！' },
  close: { en: '“{word}” is close!', vi: '“{word}” gần đúng rồi!', zh: '“{word}”很接近了！', 'zh-Hant': '「{word}」很接近了！' },
  wordWas: { en: 'the word was “{word}”.', vi: 'từ đó là “{word}”.', zh: '词语是“{word}”。', 'zh-Hant': '詞語是「{word}」。' },
  songWas: { en: 'the song was “{word}”.', vi: 'bài hát đó là “{word}”.', zh: '歌曲是“{word}”。', 'zh-Hant': '歌曲是「{word}」。' },
  skipped: { en: 'the turn was skipped.', vi: 'lượt này đã bị bỏ qua.', zh: '这一轮被跳过了。', 'zh-Hant': '這一輪被跳過了。' },
  nightFalls: { en: 'night {n} falls. everyone sleeps.', vi: 'đêm thứ {n} buông xuống. mọi người đi ngủ.', zh: '第 {n} 夜降临。所有人入睡。', 'zh-Hant': '第 {n} 夜降臨。所有人入睡。' },
  killed: { en: '{name} was killed in the night. they were {role}.', vi: '{name} đã bị giết trong đêm. người đó là {role}.', zh: '{name} 在夜里被杀了。他们是{role}。', 'zh-Hant': '{name} 在夜裡被殺了。他們是{role}。' },
  saved: { en: 'the werewolves struck, but their victim was saved.', vi: 'bầy sói đã ra tay, nhưng nạn nhân được cứu.', zh: '狼人出手了，但被害者得救了。', 'zh-Hant': '狼人出手了，但被害者得救了。' },
  quietNight: { en: 'nobody died in the night.', vi: 'không ai chết trong đêm.', zh: '昨夜无人死亡。', 'zh-Hant': '昨夜無人死亡。' },
  takesAim: { en: '{name} was the hunter and takes aim…', vi: '{name} là thợ săn và đang nhắm bắn…', zh: '{name} 是猎人，正在瞄准…', 'zh-Hant': '{name} 是獵人，正在瞄準…' },
  day: { en: 'day {n}: talk it over and vote.', vi: 'ngày thứ {n}: bàn bạc rồi bỏ phiếu.', zh: '第 {n} 天：讨论并投票。', 'zh-Hant': '第 {n} 天：討論並投票。' },
  votedOut: { en: 'the village voted out {name}. they were {role}.', vi: 'dân làng đã bỏ phiếu loại {name}. người đó là {role}.', zh: '村民投票放逐了 {name}。他们是{role}。', 'zh-Hant': '村民投票放逐了 {name}。他們是{role}。' },
  tied: { en: 'the vote was tied. nobody was voted out.', vi: 'phiếu bầu hòa nhau. không ai bị loại.', zh: '投票平局，没有人被放逐。', 'zh-Hant': '投票平局，沒有人被放逐。' },
  noVotes: { en: 'nobody voted. nobody was voted out.', vi: 'không ai bỏ phiếu. không ai bị loại.', zh: '没有人投票，没有人被放逐。', 'zh-Hant': '沒有人投票，沒有人被放逐。' },
  villageWins: { en: 'every werewolf is dead. the village wins!', vi: 'mọi ma sói đã chết. dân làng chiến thắng!', zh: '所有狼人都死了。村民获胜！', 'zh-Hant': '所有狼人都死了。村民獲勝！' },
  wolvesWin: { en: 'the werewolves outnumber the village. the werewolves win!', vi: 'ma sói đã đông hơn dân làng. ma sói chiến thắng!', zh: '狼人数量超过了村民。狼人获胜！', 'zh-Hant': '狼人數量超過了村民。狼人獲勝！' }
} satisfies Record<string, Text>;

export type NoticeId = keyof typeof NOTICES;
/** `name` is a player's name (empty for one who left); `role` is said with its article where the language has one. */
export interface Notice { id: NoticeId; name?: string; role?: RoleId; n?: number; word?: string }

export const someoneWhoLeft = () => say({ en: 'someone who left', vi: 'một người đã rời đi', zh: '已离开的玩家', 'zh-Hant': '已離開的玩家' });
/** A role as the end of "they were …": "a werewolf", "an …" in English, the role alone elsewhere. */
export function roleWithArticle(role: RoleId) {
  const english = ROLES[role].label.en;
  return say({ ...ROLES[role].label, en: `${/^[aeiou]/.test(english) ? 'an' : 'a'} ${english}` });
}
/** The notice in this player's language. */
export function noticeText(notice: Notice) {
  return say(NOTICES[notice.id] ?? { en: '' }, {
    name: notice.name || someoneWhoLeft(), word: notice.word ?? '', n: notice.n ?? 0, role: notice.role ? roleWithArticle(notice.role) : ''
  });
}
