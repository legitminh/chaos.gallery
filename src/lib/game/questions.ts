/** Icebreaker: questions whose answer becomes the first prompt of a stream. */
import { say, type Text } from '@legitminh/keyflow';

/** The questions in every language. They travel by their English text, so each player reads them in their own language. */
const ASKED: Text[] = [
  { en: 'what would your dream house have that no house has?', vi: 'ngôi nhà mơ ước của bạn có gì mà chưa nhà nào có?', zh: '你梦想中的房子会有什么别的房子都没有的东西？', 'zh-Hant': '你夢想中的房子會有什麼別的房子都沒有的東西？' },
  { en: 'what is the worst job you can imagine?', vi: 'công việc tệ nhất bạn có thể tưởng tượng là gì?', zh: '你能想到的最糟糕的工作是什么？', 'zh-Hant': '你能想到的最糟糕的工作是什麼？' },
  { en: 'what animal would you be for a day?', vi: 'nếu được làm một con vật trong một ngày, bạn chọn con gì?', zh: '如果能当一天动物，你想当什么？', 'zh-Hant': '如果能當一天動物，你想當什麼？' },
  { en: 'what is the strangest thing you have eaten?', vi: 'món kỳ lạ nhất bạn từng ăn là gì?', zh: '你吃过最奇怪的东西是什么？', 'zh-Hant': '你吃過最奇怪的東西是什麼？' },
  { en: 'what would you do with a free afternoon and no phone?', vi: 'bạn sẽ làm gì với một buổi chiều rảnh mà không có điện thoại?', zh: '一个空闲的下午又没有手机，你会做什么？', 'zh-Hant': '一個空閒的下午又沒有手機，你會做什麼？' },
  { en: 'what is a skill you wish you had?', vi: 'kỹ năng nào bạn ước mình có?', zh: '你希望自己拥有什么技能？', 'zh-Hant': '你希望自己擁有什麼技能？' },
  { en: 'what would your superhero power be, and its downside?', vi: 'siêu năng lực của bạn sẽ là gì, và nó có nhược điểm gì?', zh: '你的超能力会是什么，又有什么缺点？', 'zh-Hant': '你的超能力會是什麼，又有什麼缺點？' },
  { en: 'what is your most useless talent?', vi: 'tài lẻ vô dụng nhất của bạn là gì?', zh: '你最没用的才艺是什么？', 'zh-Hant': '你最沒用的才藝是什麼？' },
  { en: 'what would you name a boat?', vi: 'bạn sẽ đặt tên cho một chiếc thuyền là gì?', zh: '你会给一艘船起什么名字？', 'zh-Hant': '你會給一艘船取什麼名字？' },
  { en: 'what is the best snack at 2 am?', vi: 'món ăn vặt ngon nhất lúc 2 giờ sáng là gì?', zh: '凌晨两点最好的零食是什么？', 'zh-Hant': '凌晨兩點最好的零食是什麼？' },
  { en: 'what would you bring to a deserted island?', vi: 'bạn sẽ mang gì ra một hòn đảo hoang?', zh: '你会带什么去荒岛？', 'zh-Hant': '你會帶什麼去荒島？' },
  { en: 'what did you want to be when you were small?', vi: 'hồi nhỏ bạn muốn làm nghề gì?', zh: '你小时候想当什么？', 'zh-Hant': '你小時候想當什麼？' },
  { en: 'what is a weird habit of yours?', vi: 'một thói quen kỳ quặc của bạn là gì?', zh: '你有什么奇怪的习惯？', 'zh-Hant': '你有什麼奇怪的習慣？' },
  { en: 'what is the last thing that made you laugh out loud?', vi: 'điều gần đây nhất khiến bạn cười thành tiếng là gì?', zh: '最近一次让你笑出声的是什么？', 'zh-Hant': '最近一次讓你笑出聲的是什麼？' },
  { en: 'what would your theme park ride be?', vi: 'trò chơi trong công viên giải trí của bạn sẽ là gì?', zh: '你设计的游乐园项目会是什么？', 'zh-Hant': '你設計的遊樂園設施會是什麼？' },
  { en: 'what is your ideal weekend?', vi: 'cuối tuần lý tưởng của bạn là gì?', zh: '你理想的周末是什么样？', 'zh-Hant': '你理想的週末是什麼樣？' },
  { en: 'what object in your room has a story?', vi: 'đồ vật nào trong phòng bạn có một câu chuyện?', zh: '你房间里哪件东西有故事？', 'zh-Hant': '你房間裡哪件東西有故事？' },
  { en: 'what would you invent if money were no problem?', vi: 'nếu không lo về tiền, bạn sẽ phát minh ra gì?', zh: '如果不缺钱，你会发明什么？', 'zh-Hant': '如果不缺錢，你會發明什麼？' },
  { en: 'what is the most overrated food?', vi: 'món ăn bị đánh giá quá cao nhất là gì?', zh: '最被高估的食物是什么？', 'zh-Hant': '最被高估的食物是什麼？' },
  { en: 'what would your pet say about you?', vi: 'thú cưng của bạn sẽ nói gì về bạn?', zh: '你的宠物会怎么说你？', 'zh-Hant': '你的寵物會怎麼說你？' },
  { en: 'what is a hobby you tried once and gave up?', vi: 'sở thích nào bạn từng thử một lần rồi bỏ?', zh: '有什么爱好你试过一次就放弃了？', 'zh-Hant': '有什麼嗜好你試過一次就放棄了？' },
  { en: 'what is your favourite smell?', vi: 'mùi hương bạn thích nhất là gì?', zh: '你最喜欢的气味是什么？', 'zh-Hant': '你最喜歡的氣味是什麼？' },
  { en: 'what would be in your museum?', vi: 'bảo tàng của bạn sẽ trưng bày gì?', zh: '你的博物馆里会有什么？', 'zh-Hant': '你的博物館裡會有什麼？' },
  { en: 'what would you do as ruler of the world for a day?', vi: 'nếu được làm chúa tể thế giới một ngày, bạn sẽ làm gì?', zh: '如果当一天世界的统治者，你会做什么？', 'zh-Hant': '如果當一天世界的統治者，你會做什麼？' },
  { en: 'what is your go-to karaoke disaster?', vi: 'bài karaoke thảm họa ruột của bạn là gì?', zh: '你在卡拉 OK 的拿手翻车曲是什么？', 'zh-Hant': '你在卡拉 OK 的拿手翻車曲是什麼？' },
  { en: 'what is the best gift you have received?', vi: 'món quà tuyệt nhất bạn từng nhận là gì?', zh: '你收到过最好的礼物是什么？', 'zh-Hant': '你收到過最好的禮物是什麼？' },
  { en: 'where would you teleport right now?', vi: 'ngay bây giờ bạn muốn dịch chuyển tức thời đến đâu?', zh: '如果现在能瞬间移动，你想去哪里？', 'zh-Hant': '如果現在能瞬間移動，你想去哪裡？' },
  { en: 'what would the title of your autobiography be?', vi: 'tựa đề cuốn tự truyện của bạn sẽ là gì?', zh: '你的自传会叫什么名字？', 'zh-Hant': '你的自傳會叫什麼名字？' },
  { en: 'what holiday would you add to the calendar?', vi: 'bạn muốn thêm ngày lễ nào vào lịch?', zh: '你想在日历上加一个什么节日？', 'zh-Hant': '你想在日曆上加一個什麼節日？' },
  { en: 'what is a small thing that makes your day?', vi: 'điều nhỏ nhặt nào làm bạn vui cả ngày?', zh: '什么小事能让你开心一整天？', 'zh-Hant': '什麼小事能讓你開心一整天？' },
  { en: 'what would your restaurant serve?', vi: 'nhà hàng của bạn sẽ bán món gì?', zh: '你的餐厅会卖什么？', 'zh-Hant': '你的餐廳會賣什麼？' },
  { en: 'what is the weirdest dream you remember?', vi: 'giấc mơ kỳ lạ nhất bạn còn nhớ là gì?', zh: '你记得最奇怪的梦是什么？', 'zh-Hant': '你記得最奇怪的夢是什麼？' },
  { en: 'what would you do if you were invisible for an hour?', vi: 'nếu được tàng hình một tiếng, bạn sẽ làm gì?', zh: '如果隐身一小时，你会做什么？', 'zh-Hant': '如果隱身一小時，你會做什麼？' },
  { en: 'what is your secret comfort show?', vi: 'chương trình bạn lén xem để thư giãn là gì?', zh: '你偷偷用来解压的节目是什么？', 'zh-Hant': '你偷偷用來紓壓的節目是什麼？' },
  { en: 'what is a sport you would be terrible at?', vi: 'môn thể thao nào bạn sẽ chơi tệ nhất?', zh: '你会在哪项运动上表现得很糟？', 'zh-Hant': '你會在哪項運動上表現得很糟？' },
  { en: 'what would your alien disguise look like?', vi: 'nếu cải trang thành người ngoài hành tinh, bạn sẽ trông thế nào?', zh: '你的外星人伪装会是什么样子？', 'zh-Hant': '你的外星人偽裝會是什麼樣子？' },
  { en: 'what fictional place would you live in?', vi: 'bạn muốn sống ở nơi nào trong truyện hay phim?', zh: '你想住在哪个虚构的地方？', 'zh-Hant': '你想住在哪個虛構的地方？' },
  { en: 'what is the worst haircut you have had?', vi: 'kiểu tóc tệ nhất bạn từng cắt là gì?', zh: '你剪过最糟的发型是什么？', 'zh-Hant': '你剪過最糟的髮型是什麼？' },
  { en: 'what would you put in a time capsule?', vi: 'bạn sẽ bỏ gì vào hộp thời gian?', zh: '你会在时间胶囊里放什么？', 'zh-Hant': '你會在時間膠囊裡放什麼？' },
  { en: 'what is something you are weirdly good at?', vi: 'bạn giỏi một cách kỳ lạ ở việc gì?', zh: '你有什么出奇擅长的事？', 'zh-Hant': '你有什麼出奇擅長的事？' }
];
export const QUESTIONS = ASKED.map((question) => question.en);
const byEnglish = new Map(ASKED.map((question) => [question.en, question]));
/** A question in this player's language; one not on the list (from another version) as it came. */
export const questionText = (question: string) => say(byEnglish.get(question) ?? question);
/** One question per seat, all different while they last. */
export function pickQuestions(count: number) {
  const pool = [...QUESTIONS];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return Array.from({ length: count }, (_, i) => pool[i % pool.length]);
}
