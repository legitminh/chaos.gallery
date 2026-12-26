/**
 * Mode guides: a short, looping animation of how a game plays with given settings, acted out by three
 * pretend players (or teams). The steps come from the same rules the game uses, so a custom mix of
 * modifiers gets a guide too.
 */
import { roundKind, seatFor, teamsOf, totalRounds } from './rules';
import type { Settings } from './types';
import { ROLES, rolesFor, roleSummary } from './werewolf';
import { localized, say, type Text } from '@legitminh/keyflow';

export interface Stroke { d: string; color: number; fresh?: boolean }
export type Content =
  | { type: 'text'; lines: string[]; question?: string }
  | { type: 'sketch'; strokes: Stroke[]; blind?: boolean; gap?: boolean; onion?: Stroke[]; tilt?: number }
  | { type: 'empty' };
export interface Card { stream: number; seat: number; content: Content; peek?: Content; home?: boolean }
export interface Step {
  phase: 'work' | 'pass' | 'reveal' | 'vote' | 'pick' | 'guess' | 'standings' | 'wolf';
  caption: string;
  cards: Card[];
  /** The round's length as a share of the longest (speed curves); undefined: no timer. */
  timer?: number;
  /** Reveal: the steps of the first stream; flipbook frames. */
  chain?: Content[];
  frames?: Content[];
  /** Guess the word. */
  artist?: number; words?: string[]; picked?: number; chat?: { seat: number; text: string; correct?: boolean }[];
  /** Werewolf: night or day, a mark over each seat, and who is out. */
  night?: boolean; marks?: string[]; dead?: number[];
}
export interface Guide { seats: number[][]; steps: Step[] }

/** The pretend players. */
export const ACTORS = [{ name: 'ana', color: '#ff006e' }, { name: 'bo', color: '#3a86ff' }, { name: 'cy', color: '#06a77d' }, { name: 'di', color: '#fb5607' }, { name: 'ed', color: '#8338ec' }, { name: 'fay', color: '#c99700' }];

// Doodles in a 100 × 75 box, one per stream, each in a few strokes so they can grow.
const DOODLES = [
  ['M30 45 a20 17 0 1 0 40 0 a20 17 0 1 0 -40 0', 'M33 36 L38 20 L46 31 M54 31 L62 20 L67 36', 'M42 42 h3 M55 42 h3 M47 50 q3 3 6 0', 'M76 60 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M82 57 v6'],
  ['M38 38 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0', 'M50 10 v9 M50 57 v9 M22 38 h9 M69 38 h9 M30 18 l6 6 M70 18 l-6 6', 'M41 35 h7 M52 35 h7 M48 35 h4', 'M44 44 q6 5 12 0'],
  ['M30 30 h40 v25 h-40 z', 'M27 31 L50 12 L73 31', 'M38 55 l-4 12 M62 55 l4 12 M34 67 h-6 M66 67 h6', 'M46 55 v-12 h8 v12']
];
/** The pretend players' prompts, stories and answers, in the reader's language. */
const samples = () => localized({
  en: {
    prompts: [
      ['a cat running a bank', 'a cat counting coins', 'rich kitty', 'a cat robbing a piggy bank', 'tax season'],
      ['a sun wearing sunglasses', 'a cool sun', 'a sun at the beach', 'summer vibes', 'the sun is on holiday'],
      ['a house on chicken legs', 'a walking house', 'a hut going for a stroll', 'moving day', 'a house running late']
    ],
    stories: [
      ['a toaster woke up one day', 'and decided to see the sea', 'so it rolled down the hill', 'straight into a bakery', 'where it finally felt at home'],
      ['the moon was late again', 'because it overslept', 'so the stars covered for it', 'nobody noticed', 'except one owl'],
      ['my sock ran away', 'to join the circus', 'it became a famous juggler', 'and never came back', 'i still have its twin']
    ],
    questions: [['what is your ideal weekend?', 'sleeping until noon'], ['what would you invent?', 'a self-folding shirt'], ['what animal would you be?', 'a very lazy otter']],
    words: [['lighthouse', 'pizza', 'umbrella'], ['rocket', 'snail', 'castle']], chat: [['cheese?', 'pizza', 'pizza'], ['pencil?', 'rocket']], songChat: [['moonlight sonata?'], ['jingle bells?']]
  },
  vi: {
    prompts: [
      ['một con mèo làm chủ ngân hàng', 'một con mèo đếm tiền xu', 'mèo giàu', 'một con mèo trộm heo đất', 'mùa đóng thuế'],
      ['ông mặt trời đeo kính râm', 'mặt trời sành điệu', 'mặt trời ở bãi biển', 'không khí mùa hè', 'mặt trời đi nghỉ mát'],
      ['ngôi nhà có chân gà', 'ngôi nhà biết đi', 'túp lều đi dạo', 'ngày chuyển nhà', 'ngôi nhà bị trễ giờ']
    ],
    stories: [
      ['một ngày nọ, chiếc máy nướng bánh thức dậy', 'và quyết định đi ngắm biển', 'thế là nó lăn xuống đồi', 'lăn thẳng vào một tiệm bánh', 'nơi cuối cùng nó thấy như ở nhà'],
      ['mặt trăng lại đến trễ', 'vì nó ngủ quên', 'nên các vì sao che giúp', 'không ai để ý', 'trừ một con cú'],
      ['chiếc tất của tôi bỏ trốn', 'để theo đoàn xiếc', 'nó thành một nghệ sĩ tung hứng nổi tiếng', 'và không bao giờ quay về', 'tôi vẫn giữ chiếc còn lại']
    ],
    questions: [['cuối tuần lý tưởng của bạn là gì?', 'ngủ đến trưa'], ['bạn muốn phát minh ra gì?', 'chiếc áo tự gấp'], ['bạn muốn làm con vật nào?', 'một con rái cá thật lười']],
    words: [['ngọn hải đăng', 'bánh pizza', 'cái ô'], ['tên lửa', 'con ốc sên', 'lâu đài']], chat: [['phô mai?', 'bánh pizza', 'bánh pizza'], ['bút chì?', 'tên lửa']], songChat: [['moonlight sonata?'], ['jingle bells?']]
  },
  zh: {
    prompts: [
      ['一只开银行的猫', '一只数硬币的猫', '有钱的小猫', '一只偷存钱罐的猫', '报税季'],
      ['戴墨镜的太阳', '很酷的太阳', '在海滩上的太阳', '夏日氛围', '太阳去度假了'],
      ['长着鸡腿的房子', '会走路的房子', '出门散步的小屋', '搬家日', '迟到的房子']
    ],
    stories: [
      ['有一天，一台烤面包机醒了', '决定去看海', '于是它滚下了山坡', '一头撞进一家面包店', '终于在那里找到了家的感觉'],
      ['月亮又迟到了', '因为它睡过头了', '星星们帮它打掩护', '没有人发现', '除了一只猫头鹰'],
      ['我的袜子离家出走了', '去加入马戏团', '它成了有名的杂耍演员', '再也没有回来', '我还留着它的另一只']
    ],
    questions: [['你理想的周末是什么样？', '睡到中午'], ['你想发明什么？', '会自己叠好的衬衫'], ['你想当什么动物？', '一只超级懒的水獭']],
    words: [['灯塔', '披萨', '雨伞'], ['火箭', '蜗牛', '城堡']], chat: [['奶酪？', '披萨', '披萨'], ['铅笔？', '火箭']], songChat: [['月光奏鸣曲？'], ['铃儿响叮当？']]
  },
  'zh-Hant': {
    prompts: [
      ['一隻開銀行的貓', '一隻數硬幣的貓', '有錢的小貓', '一隻偷存錢筒的貓', '報稅季'],
      ['戴墨鏡的太陽', '很酷的太陽', '在海灘上的太陽', '夏日氛圍', '太陽去度假了'],
      ['長著雞腿的房子', '會走路的房子', '出門散步的小屋', '搬家日', '遲到的房子']
    ],
    stories: [
      ['有一天，一台烤麵包機醒了', '決定去看海', '於是它滾下了山坡', '一頭撞進一家麵包店', '終於在那裡找到了家的感覺'],
      ['月亮又遲到了', '因為它睡過頭了', '星星們幫它打掩護', '沒有人發現', '除了一隻貓頭鷹'],
      ['我的襪子離家出走了', '去加入馬戲團', '它成了有名的雜耍演員', '再也沒有回來', '我還留著它的另一隻']
    ],
    questions: [['你理想的週末是什麼樣？', '睡到中午'], ['你想發明什麼？', '會自己摺好的襯衫'], ['你想當什麼動物？', '一隻超級懶的水獺']],
    words: [['燈塔', '披薩', '雨傘'], ['火箭', '蝸牛', '城堡']], chat: [['起司？', '披薩', '披薩'], ['鉛筆？', '火箭']], songChat: [['月光奏鳴曲？'], ['鈴兒響叮噹？']]
  }
});
/** The guide's captions and notes. */
const G = {
  home: { en: 'every stream goes home to the player who started it.', vi: 'mọi chuỗi quay về người đã bắt đầu nó.', zh: '每条链都回到开始它的玩家手中。', 'zh-Hant': '每條鏈都回到開始它的玩家手中。' },
  keeps: { en: 'the team keeps its stream.', vi: 'đội giữ chuỗi của mình.', zh: '队伍保留自己的链。', 'zh-Hant': '隊伍保留自己的鏈。' },
  moves: { en: 'every stream moves one seat along.', vi: 'mọi chuỗi chuyền sang người kế bên.', zh: '每条链都传给下一位。', 'zh-Hant': '每條鏈都傳給下一位。' },
  testReveal: { en: 'the host exits when everyone is done, and you are back in the lobby.', vi: 'chủ phòng thoát khi mọi người xong, và bạn quay về phòng chờ.', zh: '大家都完成后房主退出，你们回到房间。', 'zh-Hant': '大家都完成後房主退出，你們回到房間。' },
  revealFlipbook: { en: 'the reveal: each flipbook plays back.', vi: 'công bố: từng cuốn sách lật được phát lại.', zh: '揭晓：每本翻页动画依次播放。', 'zh-Hant': '揭曉：每本翻頁動畫依次播放。' },
  revealStory: { en: 'the reveal: read each story from the start.', vi: 'công bố: đọc từng câu chuyện từ đầu.', zh: '揭晓：从头读每个故事。', 'zh-Hant': '揭曉：從頭讀每個故事。' },
  revealOne: { en: "the reveal: everyone's drawing, one by one.", vi: 'công bố: bức vẽ của từng người, lần lượt.', zh: '揭晓：逐一展示每个人的画。', 'zh-Hant': '揭曉：逐一展示每個人的畫。' },
  revealStreams: { en: 'the reveal: watch each stream change, step by step.', vi: 'công bố: xem từng chuỗi biến đổi qua mỗi bước.', zh: '揭晓：一步步看每条链怎么变化。', 'zh-Hant': '揭曉：一步步看每條鏈怎麼變化。' },
  voteArt: { en: "everyone votes for the best art. you can't vote for your own.", vi: 'mọi người bầu bức vẽ đẹp nhất. không được bầu cho chính mình.', zh: '大家投票选最佳画作，不能投给自己。', 'zh-Hant': '大家投票選最佳畫作，不能投給自己。' },
  voteLine: { en: "everyone votes for the best line. you can't vote for your own.", vi: 'mọi người bầu câu hay nhất. không được bầu cho chính mình.', zh: '大家投票选最佳句子，不能投给自己。', 'zh-Hant': '大家投票選最佳句子，不能投給自己。' },
  voteBoth: { en: "everyone votes for the best art and the best line. you can't vote for your own.", vi: 'mọi người bầu bức vẽ đẹp nhất và câu hay nhất. không được bầu cho chính mình.', zh: '大家投票选最佳画作和最佳句子，不能投给自己。', 'zh-Hant': '大家投票選最佳畫作和最佳句子，不能投給自己。' },
  together: { en: 'teammates share one live canvas.', vi: 'đồng đội dùng chung một khung vẽ trực tiếp.', zh: '队友共用一块实时画布。', 'zh-Hant': '隊友共用一塊即時畫布。' },
  round: { en: 'round {n}: ', vi: 'vòng {n}: ', zh: '第 {n} 轮：', 'zh-Hant': '第 {n} 輪：' },
  answer: { en: 'everyone answers a question about themselves. the answer is their first prompt.', vi: 'mọi người trả lời một câu hỏi về bản thân. câu trả lời là đề bài đầu tiên.', zh: '每个人回答一个关于自己的问题，答案就是第一个题目。', 'zh-Hant': '每個人回答一個關於自己的問題，答案就是第一個題目。' },
  storyStart: { en: 'everyone starts a story with one line.', vi: 'mọi người mở đầu một câu chuyện bằng một câu.', zh: '每个人用一句话开始一个故事。', 'zh-Hant': '每個人用一句話開始一個故事。' },
  writePrompt: { en: 'everyone writes a prompt.', vi: 'mọi người viết một đề bài.', zh: '每个人写一个题目。', 'zh-Hant': '每個人寫一個題目。' },
  describeFinal: { en: 'the starter describes the final drawing of their own stream.', vi: 'người bắt đầu tả bức vẽ cuối cùng của chuỗi mình.', zh: '开始者描述自己这条链的最后一幅画。', 'zh-Hant': '開始者描述自己這條鏈的最後一幅畫。' },
  continueLine: { en: 'continue the line you got. you only see the last one.', vi: 'viết tiếp câu bạn nhận được. bạn chỉ thấy câu cuối.', zh: '接着写你拿到的句子。你只能看到最后一句。', 'zh-Hant': '接著寫你拿到的句子。你只能看到最後一句。' },
  describe: { en: 'describe the drawing you got.', vi: 'tả bức vẽ bạn nhận được.', zh: '描述你拿到的画。', 'zh-Hant': '描述你拿到的畫。' },
  drawAnything: { en: 'draw anything. no timer, no passing.', vi: 'vẽ gì cũng được. không hẹn giờ, không chuyền.', zh: '随便画。不计时，不传递。', 'zh-Hant': '隨便畫。不計時，不傳遞。' },
  masterpiece: { en: 'everyone makes one masterpiece, with a long timer.', vi: 'mọi người vẽ một kiệt tác, với thời gian dài.', zh: '每个人用很长的时间画一幅杰作。', 'zh-Hant': '每個人用很長的時間畫一幅傑作。' },
  firstFrame: { en: 'everyone draws the first frame.', vi: 'mọi người vẽ khung hình đầu tiên.', zh: '每个人画第一帧。', 'zh-Hant': '每個人畫第一幀。' },
  drawFree: { en: 'everyone draws anything they like.', vi: 'mọi người vẽ bất cứ thứ gì mình thích.', zh: '每个人想画什么就画什么。', 'zh-Hant': '每個人想畫什麼就畫什麼。' },
  nextFrame: { en: 'draw the next frame over a faint copy of the last one.', vi: 'vẽ khung hình tiếp theo lên bản mờ của khung trước.', zh: '在上一帧的淡色副本上画下一帧。', 'zh-Hant': '在上一幀的淡色副本上畫下一幀。' },
  gap: { en: 'part of the drawing is blanked out. fill it in.', vi: 'một phần bức vẽ bị xóa trắng. hãy vẽ vào chỗ đó.', zh: '画的一部分被抹空了，把它补上。', 'zh-Hant': '畫的一部分被抹空了，把它補上。' },
  addTo: { en: 'add to the drawing you got.', vi: 'vẽ thêm vào bức vẽ bạn nhận được.', zh: '在你拿到的画上继续添加。', 'zh-Hant': '在你拿到的畫上繼續添加。' },
  redraw: { en: 'redraw the drawing you got.', vi: 'vẽ lại bức vẽ bạn nhận được.', zh: '重画你拿到的画。', 'zh-Hant': '重畫你拿到的畫。' },
  drawPrompt: { en: 'draw the prompt you got.', vi: 'vẽ đề bài bạn nhận được.', zh: '画出你拿到的题目。', 'zh-Hant': '畫出你拿到的題目。' },
  invisible: { en: ' your strokes stay invisible.', vi: ' nét vẽ của bạn bị ẩn.', zh: '你的笔画看不见。', 'zh-Hant': '你的筆畫看不見。' },
  hides: { en: ' it hides after {n} s.', vi: ' nó sẽ ẩn sau {n} giây.', zh: '{n} 秒后隐藏。', 'zh-Hant': '{n} 秒後隱藏。' },
  pickWords: { en: '{name} picks one of {n} words to draw. only they see them.', vi: '{name} chọn một trong {n} từ để vẽ. chỉ họ thấy các từ đó.', zh: '{name} 从 {n} 个词中选一个来画，只有他们能看到这些词。', 'zh-Hant': '{name} 從 {n} 個詞中選一個來畫，只有他們能看到這些詞。' },
  pickSongs: { en: '{name} picks one of {n} songs to play. only they see them.', vi: '{name} chọn một trong {n} bài hát để chơi. chỉ họ thấy các bài đó.', zh: '{name} 从 {n} 首歌中选一首来弹，只有他们能看到这些歌。', 'zh-Hant': '{name} 從 {n} 首歌中選一首來彈，只有他們能看到這些歌。' },
  guessDraw: { en: '{name} draws while everyone else guesses in chat. faster guesses score more.', vi: '{name} vẽ trong khi mọi người đoán trong khung trò chuyện. đoán càng nhanh càng nhiều điểm.', zh: '{name} 画画，其他人在聊天里猜。猜得越快得分越高。', 'zh-Hant': '{name} 畫畫，其他人在聊天裡猜。猜得越快得分越高。' },
  guessSong: { en: '{name} plays it on the keyboard while everyone else listens and guesses the title in chat. faster guesses score more.', vi: '{name} chơi bài đó trên bàn phím đàn trong khi mọi người nghe và đoán tên bài trong khung trò chuyện. đoán càng nhanh càng nhiều điểm.', zh: '{name} 用键盘弹奏，其他人边听边在聊天里猜歌名。猜得越快得分越高。', 'zh-Hant': '{name} 用鍵盤彈奏，其他人邊聽邊在聊天裡猜歌名。猜得越快得分越高。' },
  lettersShow: { en: ' letters show up over time.', vi: ' các chữ cái dần hiện ra.', zh: '字会逐渐显示出来。', 'zh-Hant': '字會逐漸顯示出來。' },
  standingsDrawn: { en: 'after everyone has drawn, the highest score wins.', vi: 'sau khi mọi người đã vẽ, ai điểm cao nhất thắng.', zh: '所有人都画完后，最高分获胜。', 'zh-Hant': '所有人都畫完後，最高分獲勝。' },
  standingsPlayed: { en: 'after everyone has played, the highest score wins.', vi: 'sau khi mọi người đã chơi, ai điểm cao nhất thắng.', zh: '所有人都弹完后，最高分获胜。', 'zh-Hant': '所有人都彈完後，最高分獲勝。' },
  wolf1: { en: 'night: everyone sleeps. only now does each player see their own role, and every power is used at the same time.', vi: 'đêm: mọi người đi ngủ. chỉ lúc này mỗi người mới thấy vai của mình, và mọi năng lực được dùng cùng lúc.', zh: '夜晚：所有人入睡。只有这时每位玩家才能看到自己的身份，所有能力同时使用。', 'zh-Hant': '夜晚：所有人入睡。只有這時每位玩家才能看到自己的身分，所有能力同時使用。' },
  wolf2: { en: 'ana the werewolf picks di to kill, bo the seer looks at ana (a werewolf!), and cy the priest blesses bo.', vi: 'ma sói ana chọn giết di, tiên tri bo soi ana (là ma sói!), và linh mục cy ban phước cho bo.', zh: '狼人 ana 选择杀 di，预言家 bo 查验 ana（是狼人！），牧师 cy 祝福 bo。', 'zh-Hant': '狼人 ana 選擇殺 di，預言家 bo 查驗 ana（是狼人！），牧師 cy 祝福 bo。' },
  wolf3: { en: 'dawn: di was killed, and was a villager. the dead show their roles.', vi: 'bình minh: di đã bị giết, và là dân làng. người chết lộ vai của mình.', zh: '黎明：di 被杀了，是村民。死者会公开身份。', 'zh-Hant': '黎明：di 被殺了，是村民。死者會公開身分。' },
  wolf4: { en: 'day: the living chat, @mention each other, take notes on players, and vote. votes can change until the day ends.', vi: 'ngày: người còn sống trò chuyện, @nhắc tên nhau, ghi chú về người chơi và bỏ phiếu. có thể đổi phiếu đến khi hết ngày.', zh: '白天：活着的人聊天、互相 @、给玩家做笔记并投票。白天结束前可以改票。', 'zh-Hant': '白天：活著的人聊天、互相 @、給玩家做筆記並投票。白天結束前可以改票。' },
  wolf5: { en: 'the most-voted player is out (a tie saves everyone). ana is voted out: a werewolf. the village wins once every werewolf is dead.', vi: 'người bị bầu nhiều nhất bị loại (hòa thì không ai bị loại). ana bị loại: là ma sói. dân làng thắng khi mọi ma sói đều đã chết.', zh: '得票最多的玩家出局（平票则全员安全）。ana 被投出局：是狼人。所有狼人都死亡时，村民获胜。', 'zh-Hant': '得票最多的玩家出局（平票則全員安全）。ana 被投出局：是狼人。所有狼人都死亡時，村民獲勝。' },
  dWords1: { en: '{n} word choices, {s} s to draw.', vi: '{n} từ để chọn, {s} giây để vẽ.', zh: '{n} 个候选词，{s} 秒画画。', 'zh-Hant': '{n} 個候選詞，{s} 秒畫畫。' },
  dLength: { en: 'guessers see how many letters the word has.', vi: 'người đoán thấy từ có bao nhiêu chữ cái.', zh: '猜的人能看到词有几个字。', 'zh-Hant': '猜的人能看到詞有幾個字。' },
  dHidden: { en: 'the word length stays hidden.', vi: 'độ dài của từ được giữ kín.', zh: '词的长度保密。', 'zh-Hant': '詞的長度保密。' },
  dSongs1: { en: '{n} song choices, {s} s to play.', vi: '{n} bài để chọn, {s} giây để chơi.', zh: '{n} 首候选歌曲，{s} 秒弹奏。', 'zh-Hant': '{n} 首候選歌曲，{s} 秒彈奏。' },
  dSongs2: { en: 'the artist plays a grid keyboard (keys 0–b, a column per octave); listeners only set their volume.', vi: 'người chơi dùng bàn phím dạng lưới (phím 0–b, mỗi cột một quãng tám); người nghe chỉ chỉnh âm lượng.', zh: '演奏者用网格键盘弹奏（按键 0–b，每列一个八度）；听的人只调音量。', 'zh-Hant': '演奏者用網格鍵盤彈奏（按鍵 0–b，每列一個八度）；聽的人只調音量。' },
  dSongs3: { en: 'titles are guessed without special characters; case and accents don’t matter.', vi: 'tên bài được đoán không cần ký tự đặc biệt; không phân biệt hoa thường và dấu.', zh: '猜歌名时不用特殊字符，不区分大小写和声调符号。', 'zh-Hant': '猜歌名時不用特殊字元，不區分大小寫和聲調符號。' },
  dTitleLength: { en: 'guessers see how many letters the title has.', vi: 'người đoán thấy tên bài có bao nhiêu chữ cái.', zh: '猜的人能看到歌名有几个字。', 'zh-Hant': '猜的人能看到歌名有幾個字。' },
  dTitleHidden: { en: 'the title length stays hidden.', vi: 'độ dài tên bài được giữ kín.', zh: '歌名的长度保密。', 'zh-Hant': '歌名的長度保密。' },
  dWolf1: { en: 'nights last {night} s, days (talk and vote) {day} s.', vi: 'đêm kéo dài {night} giây, ngày (bàn bạc và bỏ phiếu) {day} giây.', zh: '夜晚 {night} 秒，白天（讨论和投票）{day} 秒。', 'zh-Hant': '夜晚 {night} 秒，白天（討論和投票）{day} 秒。' },
  dWolf2: { en: "with 8 players: {roles}. the host's role list decides who is in play as players join.", vi: 'với 8 người chơi: {roles}. danh sách vai của chủ phòng quyết định vai nào được dùng khi người chơi vào.', zh: '8 名玩家时：{roles}。房主的身份列表决定玩家加入时用到哪些身份。', 'zh-Hant': '8 名玩家時：{roles}。房主的身分清單決定玩家加入時用到哪些身分。' },
  dAllWriting: { en: 'every round is writing.', vi: 'vòng nào cũng là viết.', zh: '每一轮都是写。', 'zh-Hant': '每一輪都是寫。' },
  dPromptThenDrawing: { en: 'a written prompt, then drawing.', vi: 'một đề bài viết, rồi toàn vẽ.', zh: '先写一个题目，然后都是画。', 'zh-Hant': '先寫一個題目，然後都是畫。' },
  dAllDrawing: { en: 'every round is drawing.', vi: 'vòng nào cũng là vẽ.', zh: '每一轮都是画。', 'zh-Hant': '每一輪都是畫。' },
  dTurnsWrite: { en: 'rounds take turns: write, draw, write…', vi: 'các vòng xen kẽ: viết, vẽ, viết…', zh: '轮流进行：写、画、写…', 'zh-Hant': '輪流進行：寫、畫、寫…' },
  dTurnsDraw: { en: 'rounds take turns: draw, write, draw…', vi: 'các vòng xen kẽ: vẽ, viết, vẽ…', zh: '轮流进行：画、写、画…', 'zh-Hant': '輪流進行：畫、寫、畫…' },
  dMemory: { en: 'from memory: what came before disappears after {n} s.', vi: 'theo trí nhớ: phần trước biến mất sau {n} giây.', zh: '凭记忆：前面的内容 {n} 秒后消失。', 'zh-Hant': '憑記憶：前面的內容 {n} 秒後消失。' },
  dBlind: { en: 'blindfold: you never see your own strokes until the reveal.', vi: 'bịt mắt: bạn không thấy nét vẽ của mình cho đến lúc công bố.', zh: '蒙眼：揭晓之前你看不到自己的笔画。', 'zh-Hant': '矇眼：揭曉之前你看不到自己的筆畫。' },
  dPile: { en: 'pile on: you draw on top of the drawing you got.', vi: 'vẽ chồng: bạn vẽ lên trên bức vẽ mình nhận được.', zh: '叠加：你在拿到的画上继续画。', 'zh-Hant': '疊加：你在拿到的畫上繼續畫。' },
  dGap: { en: 'fill the gap: a random part of the drawing you got is blanked out.', vi: 'lấp chỗ trống: một phần ngẫu nhiên của bức vẽ bạn nhận được bị xóa trắng.', zh: '填空：你拿到的画中随机一部分被抹空。', 'zh-Hant': '填空：你拿到的畫中隨機一部分被抹空。' },
  dFlipbook: { en: 'flipbook: each drawing is a frame, played {n} per second.', vi: 'sách lật: mỗi bức vẽ là một khung hình, phát {n} khung mỗi giây.', zh: '翻页动画：每幅画是一帧，每秒播放 {n} 帧。', 'zh-Hant': '翻頁動畫：每幅畫是一幀，每秒播放 {n} 幀。' },
  dBookends: { en: 'bookends: the last round goes back to whoever started the stream.', vi: 'mở đầu và kết thúc: vòng cuối quay về người đã bắt đầu chuỗi.', zh: '首尾呼应：最后一轮回到开始这条链的人。', 'zh-Hant': '首尾呼應：最後一輪回到開始這條鏈的人。' },
  dIcebreaker: { en: 'icebreaker: the first round answers a question.', vi: 'làm quen: vòng đầu trả lời một câu hỏi.', zh: '破冰：第一轮回答一个问题。', 'zh-Hant': '破冰：第一輪回答一個問題。' },
  dEveryone: { en: 'everyone is one team on one live canvas.', vi: 'mọi người là một đội trên một khung vẽ trực tiếp.', zh: '所有人是一队，共用一块实时画布。', 'zh-Hant': '所有人是一隊，共用一塊即時畫布。' },
  dTeams: { en: 'teams of {n} share a live canvas and one seat.', vi: 'các đội {n} người dùng chung một khung vẽ trực tiếp và một chỗ ngồi.', zh: '{n} 人一队，共用一块实时画布和一个位置。', 'zh-Hant': '{n} 人一隊，共用一塊即時畫布和一個位置。' },
  dHost: { en: 'no timer: the host ends each round.', vi: 'không hẹn giờ: chủ phòng kết thúc từng vòng.', zh: '不计时：由房主结束每一轮。', 'zh-Hant': '不計時：由房主結束每一輪。' },
  dFaster: { en: 'rounds get shorter as the game goes on.', vi: 'các vòng ngắn dần theo ván chơi.', zh: '随着游戏进行，每轮越来越短。', 'zh-Hant': '隨著遊戲進行，每輪越來越短。' },
  dSlower: { en: 'rounds get longer as the game goes on.', vi: 'các vòng dài dần theo ván chơi.', zh: '随着游戏进行，每轮越来越长。', 'zh-Hant': '隨著遊戲進行，每輪越來越長。' },
  dSteady: { en: 'every round has the same timer.', vi: 'vòng nào cũng có cùng thời gian.', zh: '每一轮时间相同。', 'zh-Hant': '每一輪時間相同。' }
} satisfies Record<string, Text>;

/** A bouncing ball, for flipbooks. */
const ball = (frame: number) => { const x = 18 + frame * 18, y = 55 - Math.abs(Math.sin(frame * 1.1)) * 34; return `M${x - 7} ${y} a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M10 66 h80`; };

/** How long round `round` is, as a share of the longest (speed curves). */
function timerShare(settings: Settings, round: number, total: number) {
  if (settings.speed === 'host') return undefined;
  const t = total > 1 ? round / (total - 1) : 0;
  return settings.speed === 'faster' ? (1.5 - t) / 1.5 : settings.speed === 'slower' ? (0.5 + t) / 1.5 : 1;
}

export function buildGuide(settings: Settings): Guide {
  if (settings.type === 'words' || settings.type === 'songs') return wordsGuide(settings);
  if (settings.type === 'werewolf') return wolfGuide();
  const players = ACTORS.slice(0, settings.teamSize === 1 ? 3 : settings.teamSize === 0 ? 3 : Math.min(6, Math.max(2, settings.teamSize) * 2)).map((_, i) => i);
  const seats = teamsOf(players.map(String), settings.teamSize).map((team) => team.map(Number));
  const n = seats.length;
  const total = Math.min(totalRounds(settings, players.length), 5);
  const realTotal = totalRounds(settings, players.length);
  // Show at most five rounds; with bookends keep the last (homecoming) round.
  const rounds = realTotal <= 5 ? Array.from({ length: realTotal }, (_, i) => i) : [0, 1, 2, 3, realTotal - 1];
  const steps: Step[] = [];
  /** Everything each stream holds so far. */
  const history: Content[][] = Array.from({ length: n }, () => []);
  const colorOf = (seat: number, stroke: number) => seats[seat][stroke % seats[seat].length];
  const { prompts: PROMPTS, stories: STORIES, questions: QUESTIONS } = samples();

  rounds.forEach((round, index) => {
    const kind = roundKind(settings, round, realTotal), home = settings.bookend && round === realTotal - 1 && realTotal > 1;
    if (index > 0) {
      steps.push({ phase: 'pass', caption: say(home ? G.home : n === 1 ? G.keeps : G.moves),
        cards: history.map((list, stream) => ({ stream, seat: seatFor(stream, round, n, settings, realTotal), content: list.at(-1) ?? { type: 'empty' } })) });
    }
    const cards: Card[] = [];
    for (let stream = 0; stream < n; stream++) {
      const seat = seatFor(stream, round, n, settings, realTotal), before = history[stream].at(-1), lastSketch = history[stream].findLast((item) => item.type === 'sketch');
      let content: Content;
      if (kind === 'text') {
        if (round === 0 && settings.icebreaker) content = { type: 'text', question: QUESTIONS[stream][0], lines: [QUESTIONS[stream][1]] };
        else if (settings.pattern === 'texts') content = { type: 'text', lines: STORIES[stream].slice(0, index + 1) };
        else content = { type: 'text', lines: [PROMPTS[stream][Math.min(index, 4)]] };
      } else {
        const doodle = DOODLES[stream];
        if (settings.animation) {
          const frame = history[stream].filter((item) => item.type === 'sketch').length;
          content = { type: 'sketch', strokes: [{ d: ball(frame), color: colorOf(seat, frame), fresh: true }], onion: lastSketch?.type === 'sketch' ? lastSketch.strokes.map((s) => ({ ...s, fresh: false })) : undefined };
        } else if (settings.addOn === 'gap' && lastSketch?.type === 'sketch') {
          // One part is blanked out; the next player redraws it in their own way.
          const k = (stream + index) % lastSketch.strokes.length;
          content = { type: 'sketch', strokes: lastSketch.strokes.map((s, i) => i === k ? { ...s, color: colorOf(seat, 0), fresh: true } : { ...s, fresh: false }), gap: true };
        } else if (settings.addOn !== 'off' && lastSketch?.type === 'sketch') {
          const kept = lastSketch.strokes.map((s) => ({ ...s, fresh: false }));
          const next = doodle[kept.length % doodle.length];
          content = { type: 'sketch', strokes: [...kept, { d: next, color: colorOf(seat, kept.length), fresh: true }], gap: settings.addOn === 'gap' };
        } else {
          const count = settings.addOn === 'continue' ? 1 : doodle.length;
          // Each redraw drifts a little from the last one.
          content = { type: 'sketch', strokes: doodle.slice(0, count).map((d, i) => ({ d, color: colorOf(seat, i), fresh: true })), tilt: index ? ((stream + index) % 3 - 1) * 7 + index : 0 };
        }
        if (settings.blind && content.type === 'sketch') content.blind = true;
      }
      const card: Card = { stream, seat, content, home };
      // From memory: what came before shows briefly, then hides.
      if (settings.peekSeconds > 0 && before && !(kind === 'sketch' && (settings.addOn !== 'off' || settings.animation))) card.peek = before;
      cards.push(card);
      history[stream].push(content);
    }
    steps.push({ phase: 'work', caption: workCaption(settings, round, index, realTotal, kind, home, n), cards, timer: timerShare(settings, round, realTotal) });
  });

  // The reveal: the first stream, step by step (or as a flipbook), then the vote.
  const chain = history[0].map((content) => content.type === 'sketch' ? { ...content, blind: false, onion: undefined, strokes: content.strokes.map((s) => ({ ...s, fresh: false })) } : content);
  const finalCards = history.map((list, stream) => ({ stream, seat: stream, content: list.at(-1)! }));
  if (settings.test) steps.push({ phase: 'reveal', caption: say(G.testReveal), cards: [] });
  else {
    steps.push({ phase: 'reveal', caption: say(settings.animation ? G.revealFlipbook : settings.pattern === 'texts' ? G.revealStory : total === 1 ? G.revealOne : G.revealStreams),
      cards: [], chain: settings.animation ? undefined : chain, frames: settings.animation ? chain : undefined });
    if (settings.voteArt || settings.votePrompt) {
      const made = history.flat(), art = made.some((item) => item.type === 'sketch'), lines = made.some((item) => item.type === 'text');
      const votesArt = settings.voteArt && art, votesLine = settings.votePrompt && lines;
      if (votesArt || votesLine) steps.push({ phase: 'vote', caption: say(votesArt && votesLine ? G.voteBoth : votesArt ? G.voteArt : G.voteLine), cards: finalCards.map((card) => ({ ...card, content: card.content.type === 'sketch' ? { ...card.content, blind: false, strokes: card.content.strokes.map((s) => ({ ...s, fresh: false })) } : card.content })) });
    }
  }
  return { seats, steps };
}

function workCaption(settings: Settings, round: number, index: number, total: number, kind: 'text' | 'sketch', home: boolean, seats: number) {
  const together = settings.teamSize !== 1 ? say({ en: ' ', zh: '' }) + say(G.together) : '';
  const label = settings.test ? '' : say(G.round, { n: round + 1 });
  let text: string;
  if (kind === 'text') {
    if (round === 0) text = say(settings.icebreaker ? G.answer : settings.pattern === 'texts' ? G.storyStart : G.writePrompt);
    else if (home) text = say(G.describeFinal);
    else if (settings.pattern === 'texts') text = say(G.continueLine);
    else text = say(G.describe);
  } else if (settings.test) text = say(G.drawAnything);
  else if (round === 0) text = say(total === 1 ? G.masterpiece : settings.animation ? G.firstFrame : G.drawFree);
  else if (settings.animation) text = say(G.nextFrame);
  else if (settings.addOn === 'gap') text = say(G.gap);
  else if (settings.addOn === 'continue') text = say(G.addTo);
  else if (settings.pattern === 'sketches') text = say(G.redraw);
  else text = say(G.drawPrompt);
  if (kind === 'sketch' && settings.blind) text += say(G.invisible);
  if (settings.peekSeconds > 0 && index > 0 && !(kind === 'sketch' && (settings.addOn !== 'off' || settings.animation))) text += say(G.hides, { n: settings.peekSeconds });
  if (kind === 'sketch') text += together;
  void seats;
  return label + text;
}

/** Eighth notes, for guess the song. */
const MUSIC = 'M30 58 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0 M44 58 V22 L72 16 V50 M58 50 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0 M44 30 L72 24';

function wordsGuide(settings: Settings): Guide {
  const seats = [[0], [1], [2]], steps: Step[] = [], songs = settings.type === 'songs';
  const { words, chat, songChat } = samples();
  const turns = songs ? [
    { artist: 0, words: ['Fur Elise', 'Bolero', 'Swan Lake'], picked: 0, doodle: MUSIC, chat: [{ seat: 1, text: songChat[0][0] }, { seat: 2, text: 'fur elise', correct: true }, { seat: 1, text: 'für elise', correct: true }] },
    { artist: 1, words: ['Ode to Joy', 'Habanera', 'Canon in D'], picked: 0, doodle: MUSIC, chat: [{ seat: 2, text: songChat[1][0] }, { seat: 0, text: 'ode to joy', correct: true }] }
  ] : [
    { artist: 0, words: words[0], picked: 1, doodle: 'M25 60 L50 15 L75 60 Z M38 45 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M54 38 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', chat: [{ seat: 1, text: chat[0][0] }, { seat: 2, text: chat[0][1], correct: true }, { seat: 1, text: chat[0][2], correct: true }] },
    { artist: 1, words: words[1], picked: 0, doodle: 'M50 10 q12 18 8 40 h-16 q-4 -22 8 -40 M42 50 l-8 12 M58 50 l8 12 M48 50 v10', chat: [{ seat: 2, text: chat[1][0] }, { seat: 0, text: chat[1][1], correct: true }] }
  ];
  for (const turn of turns) {
    steps.push({ phase: 'pick', caption: say(songs ? G.pickSongs : G.pickWords, { name: ACTORS[turn.artist].name, n: settings.wordChoices }), cards: [], artist: turn.artist, words: turn.words.slice(0, Math.max(1, Math.min(3, settings.wordChoices))), picked: turn.picked });
    steps.push({ phase: 'guess', caption: say(songs ? G.guessSong : G.guessDraw, { name: ACTORS[turn.artist].name }) + (settings.revealSlope ? say(G.lettersShow) : ''), cards: [{ stream: 0, seat: turn.artist, content: { type: 'sketch', strokes: [{ d: turn.doodle, color: turn.artist, fresh: true }] } }], artist: turn.artist, words: [turn.words[turn.picked]], chat: turn.chat, timer: 1 });
  }
  steps.push({ phase: 'standings', caption: say(songs ? G.standingsPlayed : G.standingsDrawn), cards: [] });
  return { seats, steps };
}

function wolfGuide(): Guide {
  // ana: werewolf, bo: seer, cy: priest, di: villager, ed: hunter.
  const seats = [[0], [1], [2], [3], [4]];
  const steps: Step[] = [
    { phase: 'wolf', night: true, caption: say(G.wolf1), cards: [], marks: ['🐺', '🔮', '✝️', '', ''] },
    { phase: 'wolf', night: true, caption: say(G.wolf2), cards: [], marks: ['🐺→di', '🔮→ana', '✝️→bo', '', ''] },
    { phase: 'wolf', caption: say(G.wolf3), cards: [], dead: [3], marks: ['', '', '', '🧑‍🌾', ''] },
    { phase: 'wolf', caption: say(G.wolf4), cards: [], dead: [3], marks: ['', '🗳 ana', '🗳 ana', '', '🗳 bo'] },
    { phase: 'wolf', caption: say(G.wolf5), cards: [], dead: [3, 0], marks: ['🐺', '', '', '🧑‍🌾', ''] }
  ];
  return { seats, steps };
}

/** The settings in plain words, for the guide page. */
export function describe(settings: Settings): string[] {
  if (settings.type === 'words') return [say(G.dWords1, { n: settings.wordChoices, s: settings.drawSeconds }), say(settings.showLength ? G.dLength : G.dHidden)];
  if (settings.type === 'songs') return [say(G.dSongs1, { n: settings.wordChoices, s: settings.drawSeconds }), say(G.dSongs2), say(G.dSongs3), say(settings.showLength ? G.dTitleLength : G.dTitleHidden)];
  if (settings.type === 'werewolf') {
    const roles = rolesFor(settings.wolfRoles, 8);
    return [say(G.dWolf1, { night: settings.nightSeconds, day: settings.daySeconds }), say(G.dWolf2, { roles: roleSummary(roles) }),
      ...Object.values(ROLES).map((role) => `${role.icon} ${say(role.label)}${say({ en: ': ', zh: '：' })}${say(role.about)}`)];
  }
  const notes: string[] = [];
  const pattern = say(settings.pattern === 'texts' ? G.dAllWriting : settings.pattern === 'sketches' ? (settings.firstKind === 'text' ? G.dPromptThenDrawing : G.dAllDrawing) : settings.firstKind === 'text' ? G.dTurnsWrite : G.dTurnsDraw);
  notes.push(pattern);
  if (settings.peekSeconds) notes.push(say(G.dMemory, { n: settings.peekSeconds }));
  if (settings.blind) notes.push(say(G.dBlind));
  if (settings.addOn === 'continue') notes.push(say(G.dPile));
  if (settings.addOn === 'gap') notes.push(say(G.dGap));
  if (settings.animation) notes.push(say(G.dFlipbook, { n: Math.round(1000 / Math.max(1, settings.frameMs)) }));
  if (settings.bookend) notes.push(say(G.dBookends));
  if (settings.icebreaker) notes.push(say(G.dIcebreaker));
  if (settings.teamSize !== 1) notes.push(settings.teamSize === 0 ? say(G.dEveryone) : say(G.dTeams, { n: settings.teamSize }));
  notes.push(say(settings.speed === 'host' ? G.dHost : settings.speed === 'faster' ? G.dFaster : settings.speed === 'slower' ? G.dSlower : G.dSteady));
  return notes;
}

