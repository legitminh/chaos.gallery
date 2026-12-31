<script lang="ts">
  import { ExitButton, HorizontalSlider, LineTextBox, NumberBox, SubKeyframe, localized, parse_number, resize_pause, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Avatar from './Avatar.svelte';
  import Overlay from './Overlay.svelte';
  import ModeGuide from './guide/ModeGuide.svelte';
  import ListEditor from './ListEditor.svelte';
  import SettingsPanel from './SettingsPanel.svelte';
  import RoleHelp from './RoleHelp.svelte';
  import RoleListEditor from './RoleListEditor.svelte';
  import GameMenu from './GameMenu.svelte';
  import { DEFAULT_ROLE_LIST, MAX_ROLE_LIST, ROLES, rolesFor, roleCounts, type RoleId } from '../game/werewolf';
  import { ToolIcon } from 'visual.editor/keyflow';
  import { PLAYLISTS, playlistOf } from '../game/songs';
  import { isTurnGame } from '../game/lists';
  import { session } from '../game/session.svelte';
  import { totalRounds, seatCount, patternLabel, CODE_PATTERN } from '../game/rules';
  import { PRESETS, presetOf, applyPreset, type Preset, type AddOn, type Pattern, type Speed, type Settings } from '../game/types';
  import { LANGUAGES, WORD_TAGS, wordsFor, type WordTag } from '../game/words';
  import { MIN_SIDE, MAX_SIDE } from '../game/images';
  import { brushSlotCount, MAX_BRUSH_SLOTS } from '../sketch/brushSlots';

  let { back }: { back: () => void } = $props();
  /** Settings (name, avatar, sign-in, display), without leaving the lobby. */
  let editing = $state(false);
  let asking = $state(false), code = $state(''), codeError = $state(false), copied = $state<'' | 'code' | 'link' | 'failed'>(''), failedCopy = $state('');
  const t = $derived(localized({
    en: {
      play: 'play', settings: 'settings', connecting: 'connecting…', cancel: 'cancel', host: 'host a lobby', random: 'join a random lobby', withCode: 'join with code',
      leave: 'leave', joining: 'joining', waitingLobby: 'waiting for the lobby…', connectingHost: 'connecting to the host…', leaveLobby: 'leave lobby', lobby: 'lobby',
      suggestions: 'suggestions', suggests: '{name} suggests {game}', aPlayer: 'a player', reconnecting: 'reconnecting…', lobbyCode: 'lobby code', code: 'code', copyCode: 'copy code', copyLink: 'copy link',
      codeCopied: 'code copied.', linkCopied: 'link copied.', copyFailed: 'copy failed: {text}', on: 'on', off: 'off', privateLobby: 'private lobby', privateOn: 'only players with the code or link can join.', privateOff: '“join random” can bring in anyone.',
      players: 'players · {count}', hostTag: 'host', you: 'you', game: 'game', type: 'type', how: 'how {game} works', gameType: 'game type: {game}', suggested: 'suggested {game} to the host.',
      custom: 'custom', customAbout: 'a custom mix of modifiers, listed below.', mixAbout: 'a mix of the modifiers below.',
      rounds: 'rounds', roundsTimesPlayers: 'rounds × players', timesPlayers: '× {n} players', turnsNow: '= {n} turns now (one drawing each)', turnNow: '= 1 turn now (one drawing each)', songTurnsNow: '= {n} turns now (one song each)', songTurnNow: '= 1 turn now (one song each)',
      roundsNow: '= {n} rounds now ({pattern})', roundNow: '= 1 round now ({pattern})', teamsCount: '{pattern}, {n} teams', teamCount: '{pattern}, 1 team',
      night: 'night', nightSeconds: 'night seconds', day: 'day (talk & vote)', daySeconds: 'day seconds', inPlay: 'in play · {n} players', inPlayOne: 'in play · 1 player', nobody: 'nobody yet', noWolf: 'no werewolf yet: the village wins at once.',
      playlist: 'playlist', playlistMenu: 'playlist: {name}', songs: '{n} songs', language: 'language', languageMenu: 'language: {name}', words: 'words', wordCount: '{n} words',
      tags: { noun: 'nouns', verb: 'verbs', adj: 'adjectives', acronym: 'acronyms', other: 'other' },
      choices: 'choices', wordChoices: 'word choices', pickTime: 'pick time', pickSeconds: 'pick seconds', playTime: 'play time', drawTime: 'draw time', playSeconds: 'play seconds', drawSeconds: 'draw seconds',
      letterCount: 'show letter count', revealSlope: 'reveal slope {n}', revealSlopeLabel: 'reveal slope', revealUpTo: 'up to {n}% of the word shows by the end', noReveal: 'no letters revealed',
      roundsAre: 'rounds are', roundsMenu: 'rounds: {name}', startWith: 'start with', writing: 'writing', drawing: 'drawing', fromMemory: 'from memory', peekSeconds: 'peek seconds', peekHides: 'what came before hides after this long', peekStays: 'what came before stays in view',
      buildOn: 'build on drawings', buildOnMenu: 'build on drawings: {name}', flipbook: 'flipbook', frame: 'frame', frameMs: 'frame milliseconds', blindfold: 'blindfold', bookends: 'bookends', icebreaker: 'icebreaker',
      teams: 'teams', teamsMenu: 'teams: {name}', teammates: 'teammates share one live canvas', timer: 'timer', timerMenu: 'timer: {name}', textRound: 'text round', textSeconds: 'text round seconds', sketchRound: 'sketch round', sketchSeconds: 'sketch round seconds', middle: '(the middle round’s length)',
      voteArt: 'vote best art', voteArtSeconds: 'art vote seconds', votePrompt: 'vote best prompt', votePromptSeconds: 'prompt vote seconds',
      canvas: 'canvas', canvasWidth: 'canvas width', canvasHeight: 'canvas height', resetCanvas: 'reset canvas', brushSlots: 'brush slots', brushSlotsAbout: 'each slot keeps its own color, brush type, size and opacity',
      start: 'start game', tip: 'tip: share the code. you can also play solo to try it out.', waiting: 'waiting for {name} to start…', theHost: 'the host',
      join: 'join', codeRule: 'codes are 5 letters, digits, - or _.',
      patterns: { alternate: 'text and sketch in turn', sketches: 'sketches after the first', texts: 'text only (story)' },
      addOns: { off: 'off', continue: 'draw on the last drawing', gap: 'fill a gap in it' },
      speeds: { steady: 'steady', faster: 'faster each round', slower: 'slower each round', host: 'no timer, host ends rounds' },
      teamSizes: { 1: 'solo', 2: 'pairs', 3: 'threes', 4: 'fours', 0: 'everyone together' } as Record<number, string>
    },
    vi: {
      play: 'chơi', settings: 'cài đặt', connecting: 'đang kết nối…', cancel: 'hủy', host: 'mở phòng', random: 'vào một phòng ngẫu nhiên', withCode: 'vào bằng mã',
      leave: 'rời đi', joining: 'đang vào', waitingLobby: 'đang chờ phòng…', connectingHost: 'đang kết nối với chủ phòng…', leaveLobby: 'rời phòng', lobby: 'phòng chờ',
      suggestions: 'gợi ý', suggests: '{name} gợi ý {game}', aPlayer: 'một người chơi', reconnecting: 'đang kết nối lại…', lobbyCode: 'mã phòng', code: 'mã', copyCode: 'chép mã', copyLink: 'chép liên kết',
      codeCopied: 'đã chép mã.', linkCopied: 'đã chép liên kết.', copyFailed: 'không chép được: {text}', on: 'bật', off: 'tắt', privateLobby: 'phòng riêng', privateOn: 'chỉ người có mã hoặc liên kết mới vào được.', privateOff: '“vào phòng ngẫu nhiên” có thể đưa bất kỳ ai vào.',
      players: 'người chơi · {count}', hostTag: 'chủ phòng', you: 'bạn', game: 'trò chơi', type: 'kiểu', how: 'cách chơi {game}', gameType: 'kiểu chơi: {game}', suggested: 'đã gợi ý {game} cho chủ phòng.',
      custom: 'tùy chỉnh', customAbout: 'một tổ hợp tùy chỉnh, liệt kê bên dưới.', mixAbout: 'một tổ hợp các tùy chọn bên dưới.',
      rounds: 'số vòng', roundsTimesPlayers: 'số vòng × số người', timesPlayers: '{n} × số người', turnsNow: '= {n} lượt (mỗi người vẽ một lần)', turnNow: '= 1 lượt (mỗi người vẽ một lần)', songTurnsNow: '= {n} lượt (mỗi người một bài)', songTurnNow: '= 1 lượt (mỗi người một bài)',
      roundsNow: '= {n} vòng ({pattern})', roundNow: '= 1 vòng ({pattern})', teamsCount: '{pattern}, {n} đội', teamCount: '{pattern}, 1 đội',
      night: 'đêm', nightSeconds: 'số giây ban đêm', day: 'ngày (bàn bạc và bỏ phiếu)', daySeconds: 'số giây ban ngày', inPlay: 'trong ván · {n} người chơi', inPlayOne: 'trong ván · 1 người chơi', nobody: 'chưa có ai', noWolf: 'chưa có ma sói: dân làng thắng ngay.',
      playlist: 'danh sách nhạc', playlistMenu: 'danh sách nhạc: {name}', songs: '{n} bài hát', language: 'ngôn ngữ', languageMenu: 'ngôn ngữ: {name}', words: 'từ', wordCount: '{n} từ',
      tags: { noun: 'danh từ', verb: 'động từ', adj: 'tính từ', acronym: 'từ viết tắt', other: 'khác' },
      choices: 'lựa chọn', wordChoices: 'số từ để chọn', pickTime: 'thời gian chọn', pickSeconds: 'số giây để chọn', playTime: 'thời gian chơi đàn', drawTime: 'thời gian vẽ', playSeconds: 'số giây chơi đàn', drawSeconds: 'số giây vẽ',
      letterCount: 'hiện số chữ cái', revealSlope: 'độ mở chữ {n}', revealSlopeLabel: 'độ mở chữ', revealUpTo: 'đến cuối lượt sẽ hiện tối đa {n}% của từ', noReveal: 'không hiện chữ cái nào',
      roundsAre: 'các vòng là', roundsMenu: 'các vòng: {name}', startWith: 'bắt đầu bằng', writing: 'viết', drawing: 'vẽ', fromMemory: 'theo trí nhớ', peekSeconds: 'số giây được xem', peekHides: 'phần trước sẽ ẩn sau khoảng thời gian này', peekStays: 'phần trước luôn hiện',
      buildOn: 'vẽ tiếp lên hình', buildOnMenu: 'vẽ tiếp lên hình: {name}', flipbook: 'sách lật', frame: 'khung hình', frameMs: 'số mili giây mỗi khung', blindfold: 'bịt mắt', bookends: 'mở đầu và kết thúc', icebreaker: 'làm quen',
      teams: 'đội', teamsMenu: 'đội: {name}', teammates: 'đồng đội dùng chung một khung vẽ trực tiếp', timer: 'hẹn giờ', timerMenu: 'hẹn giờ: {name}', textRound: 'vòng viết', textSeconds: 'số giây vòng viết', sketchRound: 'vòng vẽ', sketchSeconds: 'số giây vòng vẽ', middle: '(độ dài của vòng giữa)',
      voteArt: 'bầu tranh đẹp nhất', voteArtSeconds: 'số giây bầu tranh', votePrompt: 'bầu đề bài hay nhất', votePromptSeconds: 'số giây bầu đề bài',
      canvas: 'khung vẽ', canvasWidth: 'chiều rộng khung vẽ', canvasHeight: 'chiều cao khung vẽ', resetCanvas: 'đặt lại khung vẽ', brushSlots: 'ô cọ', brushSlotsAbout: 'mỗi ô giữ màu, loại cọ, cỡ và độ mờ riêng',
      start: 'bắt đầu', tip: 'mẹo: chia sẻ mã phòng. bạn cũng có thể chơi một mình để thử.', waiting: 'đang chờ {name} bắt đầu…', theHost: 'chủ phòng',
      join: 'vào', codeRule: 'mã gồm 5 ký tự: chữ cái, chữ số, - hoặc _.',
      patterns: { alternate: 'viết và vẽ xen kẽ', sketches: 'toàn vẽ sau lượt đầu', texts: 'chỉ viết (truyện)' },
      addOns: { off: 'tắt', continue: 'vẽ tiếp lên hình trước', gap: 'lấp chỗ trống trong hình' },
      speeds: { steady: 'đều', faster: 'nhanh dần mỗi vòng', slower: 'chậm dần mỗi vòng', host: 'không hẹn giờ, chủ phòng kết thúc vòng' },
      teamSizes: { 1: 'một mình', 2: 'từng cặp', 3: 'nhóm ba', 4: 'nhóm bốn', 0: 'tất cả cùng nhau' } as Record<number, string>
    },
    zh: {
      play: '开始玩', settings: '设置', connecting: '正在连接…', cancel: '取消', host: '创建房间', random: '随机加入房间', withCode: '用代码加入',
      leave: '离开', joining: '正在加入', waitingLobby: '正在等待房间…', connectingHost: '正在连接房主…', leaveLobby: '离开房间', lobby: '房间',
      suggestions: '推荐', suggests: '{name} 推荐了{game}', aPlayer: '一位玩家', reconnecting: '正在重新连接…', lobbyCode: '房间代码', code: '代码', copyCode: '复制代码', copyLink: '复制链接',
      codeCopied: '已复制代码。', linkCopied: '已复制链接。', copyFailed: '复制失败：{text}', on: '开', off: '关', privateLobby: '私人房间', privateOn: '只有拿到代码或链接的玩家才能加入。', privateOff: '“随机加入”可能带来任何人。',
      players: '玩家 · {count}', hostTag: '房主', you: '你', game: '游戏', type: '类型', how: '{game}怎么玩', gameType: '游戏类型：{game}', suggested: '已向房主推荐{game}。',
      custom: '自定义', customAbout: '自定义的规则组合，见下方。', mixAbout: '下方规则的组合。',
      rounds: '轮数', roundsTimesPlayers: '轮数 × 玩家数', timesPlayers: '{n} × 玩家数', turnsNow: '= 现在共 {n} 回合（每人画一次）', turnNow: '= 现在共 1 回合（每人画一次）', songTurnsNow: '= 现在共 {n} 回合（每人一首歌）', songTurnNow: '= 现在共 1 回合（每人一首歌）',
      roundsNow: '= 现在共 {n} 轮（{pattern}）', roundNow: '= 现在共 1 轮（{pattern}）', teamsCount: '{pattern}，{n} 队', teamCount: '{pattern}，1 队',
      night: '夜晚', nightSeconds: '夜晚秒数', day: '白天（讨论和投票）', daySeconds: '白天秒数', inPlay: '本局 · {n} 名玩家', inPlayOne: '本局 · 1 名玩家', nobody: '还没有人', noWolf: '还没有狼人：村民立即获胜。',
      playlist: '歌单', playlistMenu: '歌单：{name}', songs: '{n} 首歌', language: '语言', languageMenu: '语言：{name}', words: '词语', wordCount: '{n} 个词',
      tags: { noun: '名词', verb: '动词', adj: '形容词', acronym: '缩写', other: '其他' },
      choices: '选项', wordChoices: '候选词数', pickTime: '选词时间', pickSeconds: '选词秒数', playTime: '弹奏时间', drawTime: '画画时间', playSeconds: '弹奏秒数', drawSeconds: '画画秒数',
      letterCount: '显示字数', revealSlope: '提示速度 {n}', revealSlopeLabel: '提示速度', revealUpTo: '到最后最多显示词语的 {n}%', noReveal: '不显示任何字',
      roundsAre: '每轮内容', roundsMenu: '每轮：{name}', startWith: '开始于', writing: '写', drawing: '画', fromMemory: '凭记忆', peekSeconds: '查看秒数', peekHides: '前面的内容在这段时间后隐藏', peekStays: '前面的内容一直显示',
      buildOn: '在画上继续', buildOnMenu: '在画上继续：{name}', flipbook: '翻页动画', frame: '帧', frameMs: '每帧毫秒数', blindfold: '蒙眼', bookends: '首尾呼应', icebreaker: '破冰',
      teams: '队伍', teamsMenu: '队伍：{name}', teammates: '队友共用一块实时画布', timer: '计时', timerMenu: '计时：{name}', textRound: '文字轮', textSeconds: '文字轮秒数', sketchRound: '画画轮', sketchSeconds: '画画轮秒数', middle: '（中间一轮的时长）',
      voteArt: '投票选最佳画作', voteArtSeconds: '画作投票秒数', votePrompt: '投票选最佳题目', votePromptSeconds: '题目投票秒数',
      canvas: '画布', canvasWidth: '画布宽度', canvasHeight: '画布高度', resetCanvas: '重置画布', brushSlots: '画笔槽', brushSlotsAbout: '每个槽保存自己的颜色、笔刷类型、大小和不透明度',
      start: '开始游戏', tip: '提示：分享代码。你也可以单人玩来试试。', waiting: '等待 {name} 开始…', theHost: '房主',
      join: '加入', codeRule: '代码是 5 个字母、数字、- 或 _。',
      patterns: { alternate: '文字和画轮流', sketches: '第一轮之后都画画', texts: '只有文字（故事）' },
      addOns: { off: '关', continue: '在上一幅画上继续画', gap: '填补画中的空白' },
      speeds: { steady: '固定', faster: '每轮更快', slower: '每轮更慢', host: '不计时，由房主结束每轮' },
      teamSizes: { 1: '单人', 2: '两人一组', 3: '三人一组', 4: '四人一组', 0: '所有人一起' } as Record<number, string>
    },
    'zh-Hant': {
      play: '開始玩', settings: '設定', connecting: '正在連線…', cancel: '取消', host: '建立房間', random: '隨機加入房間', withCode: '用代碼加入',
      leave: '離開', joining: '正在加入', waitingLobby: '正在等待房間…', connectingHost: '正在連線房主…', leaveLobby: '離開房間', lobby: '房間',
      suggestions: '推薦', suggests: '{name} 推薦了{game}', aPlayer: '一位玩家', reconnecting: '正在重新連線…', lobbyCode: '房間代碼', code: '代碼', copyCode: '複製代碼', copyLink: '複製連結',
      codeCopied: '已複製代碼。', linkCopied: '已複製連結。', copyFailed: '複製失敗：{text}', on: '開', off: '關', privateLobby: '私人房間', privateOn: '只有拿到代碼或連結的玩家才能加入。', privateOff: '「隨機加入」可能帶來任何人。',
      players: '玩家 · {count}', hostTag: '房主', you: '你', game: '遊戲', type: '類型', how: '{game}怎麼玩', gameType: '遊戲類型：{game}', suggested: '已向房主推薦{game}。',
      custom: '自訂', customAbout: '自訂的規則組合，見下方。', mixAbout: '下方規則的組合。',
      rounds: '輪數', roundsTimesPlayers: '輪數 × 玩家數', timesPlayers: '{n} × 玩家數', turnsNow: '= 現在共 {n} 回合（每人畫一次）', turnNow: '= 現在共 1 回合（每人畫一次）', songTurnsNow: '= 現在共 {n} 回合（每人一首歌）', songTurnNow: '= 現在共 1 回合（每人一首歌）',
      roundsNow: '= 現在共 {n} 輪（{pattern}）', roundNow: '= 現在共 1 輪（{pattern}）', teamsCount: '{pattern}，{n} 隊', teamCount: '{pattern}，1 隊',
      night: '夜晚', nightSeconds: '夜晚秒數', day: '白天（討論和投票）', daySeconds: '白天秒數', inPlay: '本局 · {n} 名玩家', inPlayOne: '本局 · 1 名玩家', nobody: '還沒有人', noWolf: '還沒有狼人：村民立即獲勝。',
      playlist: '歌單', playlistMenu: '歌單：{name}', songs: '{n} 首歌', language: '語言', languageMenu: '語言：{name}', words: '詞語', wordCount: '{n} 個詞',
      tags: { noun: '名詞', verb: '動詞', adj: '形容詞', acronym: '縮寫', other: '其他' },
      choices: '選項', wordChoices: '候選詞數', pickTime: '選詞時間', pickSeconds: '選詞秒數', playTime: '彈奏時間', drawTime: '畫畫時間', playSeconds: '彈奏秒數', drawSeconds: '畫畫秒數',
      letterCount: '顯示字數', revealSlope: '提示速度 {n}', revealSlopeLabel: '提示速度', revealUpTo: '到最後最多顯示詞語的 {n}%', noReveal: '不顯示任何字',
      roundsAre: '每輪內容', roundsMenu: '每輪：{name}', startWith: '開始於', writing: '寫', drawing: '畫', fromMemory: '憑記憶', peekSeconds: '查看秒數', peekHides: '前面的內容在這段時間後隱藏', peekStays: '前面的內容一直顯示',
      buildOn: '在畫上繼續', buildOnMenu: '在畫上繼續：{name}', flipbook: '翻頁動畫', frame: '幀', frameMs: '每幀毫秒數', blindfold: '矇眼', bookends: '首尾呼應', icebreaker: '破冰',
      teams: '隊伍', teamsMenu: '隊伍：{name}', teammates: '隊友共用一塊即時畫布', timer: '計時', timerMenu: '計時：{name}', textRound: '文字輪', textSeconds: '文字輪秒數', sketchRound: '畫畫輪', sketchSeconds: '畫畫輪秒數', middle: '（中間一輪的時長）',
      voteArt: '投票選最佳畫作', voteArtSeconds: '畫作投票秒數', votePrompt: '投票選最佳題目', votePromptSeconds: '題目投票秒數',
      canvas: '畫布', canvasWidth: '畫布寬度', canvasHeight: '畫布高度', resetCanvas: '重設畫布', brushSlots: '畫筆槽', brushSlotsAbout: '每個槽保存自己的顏色、筆刷類型、大小和不透明度',
      start: '開始遊戲', tip: '提示：分享代碼。你也可以單人玩來試試。', waiting: '等待 {name} 開始…', theHost: '房主',
      join: '加入', codeRule: '代碼是 5 個字母、數字、- 或 _。',
      patterns: { alternate: '文字和畫輪流', sketches: '第一輪之後都畫畫', texts: '只有文字（故事）' },
      addOns: { off: '關', continue: '在上一幅畫上繼續畫', gap: '填補畫中的空白' },
      speeds: { steady: '固定', faster: '每輪更快', slower: '每輪更慢', host: '不計時，由房主結束每輪' },
      teamSizes: { 1: '單人', 2: '兩人一組', 3: '三人一組', 4: '四人一組', 0: '所有人一起' } as Record<number, string>
    }
  }));
  const shared = $derived(session.shared);
  const host = $derived(session.isHost);
  const settings = $derived(shared?.settings);
  const rounds = $derived(settings && shared ? totalRounds(settings, shared.players.length) : 1);

  function joinWithCode() {
    const value = code.trim();
    if (!CODE_PATTERN.test(value)) { codeError = true; return; }
    asking = false; codeError = false;
    void session.joinCode(value);
  }
  async function copy(text: string, what: 'code' | 'link') {
    try { await navigator.clipboard.writeText(text); copied = what; } catch { copied = 'failed'; failedCopy = text; }
    setTimeout(() => copied = '', 2500);
  }
  const link = $derived(shared ? `${location.origin}${location.pathname}?join=${shared.code}` : '');
  const seconds = (value: number) => `${value} s`;
  /** Peek time: 0 is off, and typing "off" turns it off. */
  const peekText = (value: number) => value ? seconds(value) : t.off;
  const peekParse = (text: string) => /^\s*off\s*$/i.test(text) || text.trim() === t.off ? 0 : parse_number(text, 's');
  /** Rounds per player read "× 2"; typing 2, x2 or × 2 all mean 2. */
  const roundsParse = (text: string) => parse_number(text.replace(/^\s*[×x*]\s*/i, ''));
  /** The turn modes: guess the word, guess the song. */
  const words = $derived(!!settings && isTurnGame(settings));
  const songs = $derived(settings?.type === 'songs');
  const wolf = $derived(settings?.type === 'werewolf');
  const roleList = $derived<RoleId[]>(settings?.wolfRoles ?? DEFAULT_ROLE_LIST);
  const inPlay = $derived(rolesFor(roleList, shared?.players.length ?? 0));
  const setRoles = (list: RoleId[]) => session.updateSettings({ wolfRoles: list.slice(0, MAX_ROLE_LIST) });
  /** The role list editor's tool: while one is on, Escape turns it off instead of leaving the lobby. */
  let roleTool = $state<'insert' | 'edit' | 'remove'>();
  const preset = $derived(settings ? presetOf(settings) : undefined);
  const typeLabel = $derived(preset ? say(preset.label) : t.custom);
  const test = $derived(!!settings?.test);
  const seatTotal = $derived(settings && shared ? seatCount(settings, shared.players.length) : 1);
  const PATTERNS = $derived((['alternate', 'sketches', 'texts'] as Pattern[]).map((id) => ({ id, label: t.patterns[id] })));
  const ADD_ONS = $derived((['off', 'continue', 'gap'] as AddOn[]).map((id) => ({ id, label: t.addOns[id] })));
  const SPEEDS = $derived((['steady', 'faster', 'slower', 'host'] as Speed[]).map((id) => ({ id, label: t.speeds[id] })));
  const TEAMS = $derived([1, 2, 3, 4, 0].map((id) => ({ id, label: t.teamSizes[id] })));
  const onOff = (on: boolean) => on ? t.on : t.off;
  /** A choice menu in the house style: the current option carries a ✓. */
  const menu = <T,>(options: { id: T; label: string }[], current: T, key: keyof Settings) =>
    options.map((option) => ({ id: String(option.id), label: option.id === current ? `${option.label} ✓` : option.label, on_select: () => session.updateSettings({ [key]: option.id } as Partial<Settings>) }));
  /** The mode guide: a preset from the menu, or the lobby's current settings. */
  let guideOpen = $state(false), guide = $state<{ title: string; about: string; settings: Settings }>();
  function explain(item?: Preset) {
    if (!settings) return;
    guide = item ? { title: say(item.label), about: say(item.about), settings: { ...$state.snapshot(settings), ...applyPreset($state.snapshot(settings), item) } as Settings }
      : { title: typeLabel, about: preset ? say(preset.about) : t.customAbout, settings: $state.snapshot(settings) as Settings };
    guideOpen = true;
  }
  /** The host switches to a game type; anyone else suggests it to the host. */
  let suggested = $state<Preset>(), suggestedTimer: ReturnType<typeof setTimeout> | undefined;
  function choosePreset(item: Preset) {
    if (!settings) return;
    if (host) { session.updateSettings(applyPreset(settings, item)); return; }
    session.suggest(item.id);
    suggested = item; clearTimeout(suggestedTimer);
    suggestedTimer = setTimeout(() => suggested = undefined, 4000);
  }
  const labelOf = <T,>(options: { id: T; label: string }[], current: T) => options.find((option) => option.id === current)?.label ?? String(current);
  const languageLabel = $derived(LANGUAGES.find((language) => language.id === settings?.language)?.label ?? settings?.language);
  const bankSize = $derived(settings ? wordsFor(settings.language, settings.wordTags).length : 0);
  function toggleTag(tag: WordTag) {
    if (!settings) return;
    const tags = settings.wordTags.includes(tag) ? settings.wordTags.filter((item) => item !== tag) : [...settings.wordTags, tag];
    if (tags.length) session.updateSettings({ wordTags: tags });
  }
  let slope = $state(0);
  $effect(() => { slope = settings?.revealSlope ?? 0; });
</script>

<div class="page">
  {#if session.status !== 'joined'}
    <div class="toolbar"><ExitButton on_close={back} /><h1>{t.play}</h1><span class="spacer"></span><Control onclick={() => editing = true} aria-label={t.settings}><ToolIcon name="settings" /></Control></div>
    {#if session.status === 'connecting'}
      <p aria-live="polite">{t.connecting}</p>
      <Control onclick={() => session.leave()}>{t.cancel}</Control>
    {:else}
      <div class="stack choices">
        <Control onclick={() => void session.host()}>{t.host}</Control>
        <Control onclick={() => void session.joinRandom()}>{t.random}</Control>
        <Control onclick={() => { asking = true; code = ''; codeError = false; }}>{t.withCode}</Control>
      </div>
      {#if session.error}<p class="notice" role="alert">{say(session.error)}</p>{/if}
    {/if}
  {:else if !shared}
    <div class="toolbar"><Control keys="esc" onclick={() => session.leave()}>{t.leave}</Control><h1>{t.joining}</h1></div>
    <p aria-live="polite">{session.linked ? t.waitingLobby : t.connectingHost}</p>
  {:else if settings}
    <div class="toolbar">
      <Control keys={roleTool ? undefined : 'esc'} onclick={() => session.leave()}>{t.leaveLobby}</Control>
      <h1>{t.lobby}</h1>
      <span class="spacer"></span>
      {#if host}
        <!-- Players' game type suggestions stream in here and fade. -->
        <span class="suggestions" role="log" aria-live="polite" aria-label={t.suggestions}>
          {#each session.suggestions as item (item.id)}{@const game = PRESETS.find((preset) => preset.id === item.preset)}<span class="suggestion">{say(t.suggests, { name: item.name || t.aPlayer, game: game ? say(game.label) : item.preset })}</span>{/each}
        </span>
      {/if}
      {#if !session.linked || session.reconnecting}<span class="notice" role="status">{t.reconnecting}</span>{/if}
      <Control onclick={() => editing = true} aria-label={t.settings}><ToolIcon name="settings" /></Control>
    </div>

    <section class="code-row" aria-label={t.lobbyCode}>
      <span class="muted">{t.code}</span> <code class="code">{shared.code}</code>
      <Control onclick={() => void copy(shared.code, 'code')}>{t.copyCode}</Control>
      <Control onclick={() => void copy(link, 'link')}>{t.copyLink}</Control>
      <span role="status" class="muted">{copied === 'code' ? t.codeCopied : copied === 'link' ? t.linkCopied : copied === 'failed' ? say(t.copyFailed, { text: failedCopy }) : ''}</span>
    </section>
    <div class="row">
      {#if host}<Control onclick={() => session.updateSettings({ privateLobby: !settings.privateLobby })} aria-pressed={settings.privateLobby}>{t.privateLobby}: {onOff(settings.privateLobby)}</Control>
      {:else}<span>{t.privateLobby}: <strong>{onOff(settings.privateLobby)}</strong></span>{/if}
      <span class="muted">{settings.privateLobby ? t.privateOn : t.privateOff}</span>
    </div>

    <h2>{say(t.players, { count: shared.players.length })}</h2>
    <ul class="players">
      {#each shared.players as player (player.id)}
        <li>
          <Avatar id={player.id} name={player.name} src={session.avatars[player.id]} />
          <span class="name">{player.name}</span>
          {#if player.id === shared.hostId}<span class="tag">{t.hostTag}</span>{/if}
          {#if player.id === session.selfId}<span class="tag muted">{t.you}</span>{/if}
          {#if player.away}<span class="tag muted">{t.reconnecting}</span>{/if}
        </li>
      {/each}
    </ul>

    <h2>{t.game}</h2>
    <div class="settings" class:readonly={!host}>
      <div class="row">
        <span class="stream-label">{t.type}</span>
        <Control class="help" onclick={() => explain()} aria-label={say(t.how, { game: typeLabel })} title={say(t.how, { game: typeLabel })}><span class="help-mark" aria-hidden="true">?</span></Control>
        <!-- Everyone can browse the game types and their guides; a player who isn't the host suggests one instead. -->
        <GameMenu label={say(t.gameType, { game: typeLabel })} current={preset?.id} {host} explain={(item) => explain(item)} choose={choosePreset} />
        {#if suggested}<span class="muted" role="status">{say(t.suggested, { game: say(suggested.label) })}</span>{/if}
        <span class="muted">{preset ? say(preset.about) : t.mixAbout}</span>
      </div>
      {#if !test && !wolf}
      <div class="row">
        <span class="stream-label">{t.rounds}</span>
        {#if host}
          <NumberBox value={settings.rounds} min={settings.perPlayer ? 0.5 : 1} max={settings.perPlayer ? 4 : 64} step={settings.perPlayer ? 0.5 : 1} width="5ch" label={t.rounds}
            format={(value) => settings.perPlayer ? `× ${value}` : String(value)} parse={roundsParse} onchange={(value) => session.updateSettings({ rounds: value })} />
          <Control onclick={() => session.updateSettings({ perPlayer: !settings.perPlayer, rounds: 1 })} aria-pressed={settings.perPlayer}>{t.roundsTimesPlayers}: {onOff(settings.perPlayer)}</Control>
        {:else}<strong>{settings.perPlayer ? say(t.timesPlayers, { n: settings.rounds }) : settings.rounds}</strong>{/if}
        {#if words}<span class="muted">{say(songs ? (rounds === 1 ? t.songTurnNow : t.songTurnsNow) : (rounds === 1 ? t.turnNow : t.turnsNow), { n: rounds })}</span>
        {:else}<span class="muted">{say(rounds === 1 ? t.roundNow : t.roundsNow, { n: rounds, pattern: seatTotal !== shared.players.length ? say(seatTotal === 1 ? t.teamCount : t.teamsCount, { pattern: patternLabel(settings), n: seatTotal }) : patternLabel(settings) })}</span>{/if}
      </div>
      {/if}
      {#if wolf}
        <div class="row">
          <span class="stream-label">{t.night}</span>
          {#if host}<NumberBox value={settings.nightSeconds} min={10} max={300} step={5} width="5ch" label={t.nightSeconds} unit="s" onchange={(value) => session.updateSettings({ nightSeconds: value })} />
          {:else}<strong>{seconds(settings.nightSeconds)}</strong>{/if}
          <span class="stream-label">{t.day}</span>
          {#if host}<NumberBox value={settings.daySeconds} min={20} max={900} step={10} width="5ch" label={t.daySeconds} unit="s" onchange={(value) => session.updateSettings({ daySeconds: value })} />
          {:else}<strong>{seconds(settings.daySeconds)}</strong>{/if}
        </div>
        <div class="row in-play">
          <span class="stream-label">{say(shared.players.length === 1 ? t.inPlayOne : t.inPlay, { n: shared.players.length })}</span>
          {#each roleCounts(inPlay) as [id, count] (id)}
            <span class="pair">{count} × <span aria-hidden="true">{ROLES[id].icon}</span>{say(ROLES[id].label)}<RoleHelp role={id} /></span>
          {:else}<strong>{t.nobody}</strong>{/each}
          {#if !inPlay.includes('werewolf')}<span class="notice">{t.noWolf}</span>{/if}
        </div>
        <RoleListEditor list={roleList} {host} players={shared.players.length} set={setRoles} bind:tool={roleTool} />
      {:else if words}
        {#if songs}
        <div class="row">
          <span class="stream-label">{t.playlist}</span>
          {#if host}
            <SubKeyframe label={say(t.playlistMenu, { name: say(playlistOf(settings.playlist).label) })} items={PLAYLISTS.map((list) => ({ id: list.id, label: list.id === settings.playlist ? `${say(list.label)} ✓` : say(list.label), on_select: () => session.updateSettings({ playlist: list.id }) }))} />
          {:else}<strong>{say(playlistOf(settings.playlist).label)}</strong>{/if}
          <span class="muted">{say(t.songs, { n: playlistOf(settings.playlist).songs.length })}</span>
        </div>
        {:else}
        <div class="row">
          <span class="stream-label">{t.language}</span>
          {#if host}
            <SubKeyframe label={say(t.languageMenu, { name: languageLabel ?? '' })} items={LANGUAGES.map((language) => ({ id: language.id, label: language.id === settings.language ? `${language.label} ✓` : language.label, on_select: () => session.updateSettings({ language: language.id }) }))} />
          {:else}<strong>{languageLabel}</strong>{/if}
        </div>
        <div class="row">
          <span class="stream-label">{t.words}</span>
          {#each WORD_TAGS as tag (tag)}
            {@const on = settings.wordTags.includes(tag)}
            {#if host}<Control onclick={() => toggleTag(tag)} aria-pressed={on}>{t.tags[tag]}{on ? ' ✓' : ''}</Control>
            {:else if on}<strong>{t.tags[tag]}</strong>{/if}
          {/each}
          <span class="muted">{say(t.wordCount, { n: bankSize })}</span>
        </div>
        {/if}
        <ListEditor {settings} {host} />
        <div class="row">
          <span class="stream-label">{t.choices}</span>
          {#if host}<NumberBox value={settings.wordChoices} min={1} max={10} step={1} width="4ch" label={t.wordChoices} onchange={(value) => session.updateSettings({ wordChoices: value })} />
          {:else}<strong>{settings.wordChoices}</strong>{/if}
          <span class="stream-label">{t.pickTime}</span>
          {#if host}<NumberBox value={settings.chooseSeconds} min={3} max={120} step={1} width="5ch" label={t.pickSeconds} unit="s" onchange={(value) => session.updateSettings({ chooseSeconds: value })} />
          {:else}<strong>{seconds(settings.chooseSeconds)}</strong>{/if}
          <span class="stream-label">{songs ? t.playTime : t.drawTime}</span>
          {#if host}<NumberBox value={settings.drawSeconds} min={10} max={900} step={5} width="5ch" label={songs ? t.playSeconds : t.drawSeconds} unit="s" onchange={(value) => session.updateSettings({ drawSeconds: value })} />
          {:else}<strong>{seconds(settings.drawSeconds)}</strong>{/if}
        </div>
        <div class="row">
          {#if host}<Control onclick={() => session.updateSettings({ showLength: !settings.showLength })} aria-pressed={settings.showLength}>{t.letterCount}: {onOff(settings.showLength)}</Control>
          {:else}<span>{t.letterCount}: <strong>{onOff(settings.showLength)}</strong></span>{/if}
        </div>
        <div class="row">
          <span class="stream-label" use:resize_pause>{say(t.revealSlope, { n: settings.revealSlope.toFixed(2) })}</span>
          {#if host}<HorizontalSlider bind:value={slope} min={0} max={1} step={0.05} label={t.revealSlopeLabel} onchange={(value) => session.updateSettings({ revealSlope: value })} />{/if}
          <span class="muted">{settings.revealSlope ? say(t.revealUpTo, { n: Math.round(settings.revealSlope * 100) }) : t.noReveal}</span>
        </div>
      {:else}
      {#snippet toggle(key: 'blind' | 'animation' | 'bookend' | 'icebreaker', label: string)}
        {#if host}<Control onclick={() => session.updateSettings({ [key]: !settings[key] })} aria-pressed={settings[key]}>{label}: {onOff(settings[key])}</Control>
        {:else}<span>{label}: <strong>{onOff(settings[key])}</strong></span>{/if}
      {/snippet}
      {#if !test}
      <div class="row">
        <span class="stream-label">{t.roundsAre}</span>
        {#if host}<SubKeyframe label={say(t.roundsMenu, { name: labelOf(PATTERNS, settings.pattern) })} items={menu(PATTERNS, settings.pattern, 'pattern')} />
        {:else}<strong>{labelOf(PATTERNS, settings.pattern)}</strong>{/if}
        {#if settings.pattern !== 'texts'}
          {#if host}<Control onclick={() => session.updateSettings({ firstKind: settings.firstKind === 'text' ? 'sketch' : 'text' })} aria-pressed={settings.firstKind === 'sketch'}>{t.startWith}: {settings.firstKind === 'text' ? t.writing : t.drawing}</Control>
          {:else}<span>{t.startWith}: <strong>{settings.firstKind === 'text' ? t.writing : t.drawing}</strong></span>{/if}
        {/if}
      </div>
      <div class="row">
        <span class="stream-label">{t.fromMemory}</span>
        {#if host}<NumberBox value={settings.peekSeconds} min={0} max={60} step={1} width="5ch" label={t.peekSeconds} format={peekText} parse={peekParse} onchange={(value) => session.updateSettings({ peekSeconds: value })} />
        {:else}<strong>{settings.peekSeconds ? seconds(settings.peekSeconds) : t.off}</strong>{/if}
        <span class="muted">{settings.peekSeconds ? t.peekHides : t.peekStays}</span>
      </div>
      <div class="row">
        <span class="stream-label">{t.buildOn}</span>
        {#if host}<SubKeyframe label={say(t.buildOnMenu, { name: labelOf(ADD_ONS, settings.addOn) })} items={menu(ADD_ONS, settings.addOn, 'addOn')} />
        {:else}<strong>{labelOf(ADD_ONS, settings.addOn)}</strong>{/if}
      </div>
      <div class="row">
        {@render toggle('animation', t.flipbook)}
        {#if settings.animation}
          <span class="stream-label">{t.frame}</span>
          {#if host}<NumberBox value={settings.frameMs} min={40} max={2000} step={10} width="6ch" label={t.frameMs} unit="ms" onchange={(value) => session.updateSettings({ frameMs: value })} />
          {:else}<strong>{settings.frameMs} ms</strong>{/if}
        {/if}
        {@render toggle('blind', t.blindfold)}
        {@render toggle('bookend', t.bookends)}
        {@render toggle('icebreaker', t.icebreaker)}
      </div>
      {/if}
      <div class="row">
        <span class="stream-label">{t.teams}</span>
        {#if host}<SubKeyframe label={say(t.teamsMenu, { name: labelOf(TEAMS, settings.teamSize) })} items={menu(TEAMS, settings.teamSize, 'teamSize')} />
        {:else}<strong>{labelOf(TEAMS, settings.teamSize)}</strong>{/if}
        {#if settings.teamSize !== 1}<span class="muted">{t.teammates}</span>{/if}
      </div>
      {#if !test}
      <div class="row">
        <span class="stream-label">{t.timer}</span>
        {#if host}<SubKeyframe label={say(t.timerMenu, { name: labelOf(SPEEDS, settings.speed) })} items={menu(SPEEDS, settings.speed, 'speed')} />
        {:else}<strong>{labelOf(SPEEDS, settings.speed)}</strong>{/if}
      </div>
      {/if}
      {#if settings.speed !== 'host'}
      <div class="row">
        <span class="stream-label">{t.textRound}</span>
        {#if host}<NumberBox value={settings.textSeconds} min={5} max={600} step={5} width="5ch" label={t.textSeconds} unit="s" onchange={(value) => session.updateSettings({ textSeconds: value })} />
        {:else}<strong>{seconds(settings.textSeconds)}</strong>{/if}
        <span class="stream-label">{t.sketchRound}</span>
        {#if host}<NumberBox value={settings.sketchSeconds} min={10} max={900} step={5} width="5ch" label={t.sketchSeconds} unit="s" onchange={(value) => session.updateSettings({ sketchSeconds: value })} />
        {:else}<strong>{seconds(settings.sketchSeconds)}</strong>{/if}
        {#if settings.speed !== 'steady'}<span class="muted">{t.middle}</span>{/if}
      </div>
      {/if}
      {#if !test}
      <div class="row">
        {#if host}<Control onclick={() => session.updateSettings({ voteArt: !settings.voteArt })} aria-pressed={settings.voteArt}>{t.voteArt}: {onOff(settings.voteArt)}</Control>
        {:else}<span>{t.voteArt}: <strong>{onOff(settings.voteArt)}</strong></span>{/if}
        {#if settings.voteArt}
          {#if host}<NumberBox value={settings.voteArtSeconds} min={5} max={120} step={0.5} width="5ch" label={t.voteArtSeconds} unit="s" onchange={(value) => session.updateSettings({ voteArtSeconds: value })} />
          {:else}<strong>{seconds(settings.voteArtSeconds)}</strong>{/if}
        {/if}
      </div>
      <div class="row">
        {#if host}<Control onclick={() => session.updateSettings({ votePrompt: !settings.votePrompt })} aria-pressed={settings.votePrompt}>{t.votePrompt}: {onOff(settings.votePrompt)}</Control>
        {:else}<span>{t.votePrompt}: <strong>{onOff(settings.votePrompt)}</strong></span>{/if}
        {#if settings.votePrompt}
          {#if host}<NumberBox value={settings.votePromptSeconds} min={5} max={120} step={0.5} width="5ch" label={t.votePromptSeconds} unit="s" onchange={(value) => session.updateSettings({ votePromptSeconds: value })} />
          {:else}<strong>{seconds(settings.votePromptSeconds)}</strong>{/if}
        {/if}
      </div>
      {/if}
      {/if}
      {#if !songs && !wolf}
      <div class="row">
        <span class="stream-label">{t.canvas}</span>
        {#if host}
          <NumberBox value={settings.canvasWidth} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label={t.canvasWidth} unit="w" onchange={(value) => session.updateSettings({ canvasWidth: value })} />
          <span aria-hidden="true">×</span>
          <NumberBox value={settings.canvasHeight} min={MIN_SIDE} max={MAX_SIDE} step={1} width="6ch" label={t.canvasHeight} unit="h" onchange={(value) => session.updateSettings({ canvasHeight: value })} />
          <Control onclick={() => session.updateSettings({ canvasWidth: 4096, canvasHeight: 3072 })}>{t.resetCanvas}</Control>
        {:else}<strong>{settings.canvasWidth} × {settings.canvasHeight} px</strong>{/if}
      </div>
      <div class="row">
        <span class="stream-label">{t.brushSlots}</span>
        {#if host}<NumberBox value={brushSlotCount(settings.brushSlots)} min={1} max={MAX_BRUSH_SLOTS} step={1} width="3ch" label={t.brushSlots} onchange={(value) => session.updateSettings({ brushSlots: brushSlotCount(value) })} />
        {:else}<strong>{brushSlotCount(settings.brushSlots)}</strong>{/if}
        <span class="muted">{t.brushSlotsAbout}</span>
      </div>
      {/if}
    </div>

    <div class="row start">
      {#if host}<Control onclick={() => session.start()}>{t.start}</Control>
        {#if shared.players.length < 2}<span class="muted">{t.tip}</span>{/if}
      {:else}<span class="muted">{say(t.waiting, { name: shared.players.find((player) => player.id === shared.hostId)?.name ?? t.theHost })}</span>{/if}
    </div>
  {/if}
</div>

{#if guide}<ModeGuide bind:open={guideOpen} title={guide.title} about={guide.about} settings={guide.settings} />{/if}

<Overlay bind:open={editing} label={t.settings}>
  <div class="toolbar"><ExitButton on_close={() => editing = false} /><h1>{t.settings}</h1></div>
  <SettingsPanel />
</Overlay>

<Overlay bind:open={asking} label={t.withCode}>
  <h2>{t.withCode}</h2>
  <div class="row">
    <LineTextBox bind:value={code} label={t.lobbyCode} placeholder="AbC-9" maxlength={5} onexit={(_, reason) => { if (reason !== 'outside' && code.trim()) joinWithCode(); }} />
  </div>
  {#if codeError}<p class="notice" role="alert">{t.codeRule}</p>{/if}
  <div class="row">
    <Control onclick={joinWithCode}>{t.join}</Control>
    <ExitButton label={t.cancel} on_close={() => asking = false} />
  </div>
</Overlay>

<style>
  .choices { margin-top: calc(var(--min-box) / 2); }
  .suggestions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0 1ch; min-width: 0; }
  .suggestion { animation: suggestion 8s linear forwards; white-space: nowrap; }
  @keyframes suggestion { 0% { opacity: 0; } 4%, 85% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .suggestion { animation: none; } }
  .code-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3ch .8ch; margin: calc(var(--min-box) / 3) 0; }
  .code { font-size: calc(var(--min-box) * .8); font-weight: 700; letter-spacing: .12em; padding: 0 .4ch; border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .players { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 4); }
  .players li { display: inline-flex; align-items: center; gap: .6ch; padding: 4px 10px 4px 4px; border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--tertiary) 60%, transparent); animation: pop .3s ease-out; }
  .name { font-weight: 600; max-width: 16ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { font-size: .8em; padding: 0 .5ch; border-radius: 4px; background: color-mix(in srgb, var(--accent) 35%, transparent); }
  .start { margin-top: calc(var(--min-box) / 2); }
  :global(.help) { flex: none; }
  :global(.help button) { border-radius: 999px; white-space: nowrap; }
  /* Keyflow wraps a button's shortcut and label when tight; keep the ? beside its shortcut. */
  :global(.help .button) { flex-wrap: nowrap; }
  .help-mark { display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border-radius: 50%; border: 2px solid currentColor; font-weight: 800; font-size: .85em; line-height: 1; }
  .in-play { gap: calc(var(--min-box) / 6) calc(var(--min-box) / 2); }
  @keyframes pop { from { transform: scale(.7); opacity: 0; } }
</style>
