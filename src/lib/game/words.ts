/**
 * Word banks for "guess the word". Words are separated by whitespace; an underscore stands for a
 * space inside a word ("máy_bay" is played as "máy bay"). Spaces count as characters.
 */
export type WordTag = 'noun' | 'verb' | 'adj' | 'acronym' | 'other';
export const WORD_TAGS: WordTag[] = ['noun', 'verb', 'adj', 'acronym', 'other'];
export type Language = 'en' | 'zh' | 'vi';
export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'en', label: 'english' }, { id: 'zh', label: '中文' }, { id: 'vi', label: 'tiếng việt' }
];

const BANKS: Record<Language, Record<WordTag, string>> = {
  en: {
    noun: `apple banana cherry grape lemon orange pear pineapple strawberry watermelon carrot potato tomato onion
      mushroom pizza burger sandwich taco sushi noodles cookie cake donut pancake waffle popcorn cheese egg bread
      cat dog fish bird horse cow pig sheep chicken duck rabbit mouse frog snake turtle lion tiger bear wolf fox
      monkey giraffe elephant zebra penguin owl shark whale octopus crab snail spider bee butterfly ant dinosaur
      dragon unicorn ghost robot alien vampire zombie wizard pirate ninja knight princess king queen clown
      house castle tent bridge tower lighthouse church school hospital igloo pyramid windmill barn skyscraper
      car bus train plane boat ship bicycle motorcycle rocket helicopter submarine tractor skateboard scooter
      tree flower cactus leaf mountain volcano island beach river waterfall cloud rainbow sun moon star planet
      comet tornado lightning snowman snowflake fire ice desert forest cave
      chair table bed lamp clock door window key lock mirror toilet bathtub sofa ladder umbrella candle
      phone computer keyboard camera television radio guitar piano drum violin trumpet microphone headphones
      book pencil scissors backpack glasses hat crown shoe sock glove scarf shirt dress tie ring necklace
      ball kite balloon puzzle dice sword shield bow arrow hammer saw shovel axe anchor magnet battery
      toothbrush soap towel bucket broom basket bottle cup fork spoon knife plate bowl pan teapot
      tooth eye nose ear hand foot heart brain skeleton skull mustache beard
      treasure map compass globe flag trophy medal gift envelope stamp coin wallet`,
    verb: `run jump swim fly climb dance sing cry laugh sleep eat drink cook bake read write draw paint
      throw catch kick punch push pull dig fish ski surf skate sneeze yawn wave clap hug kiss wink
      whisper shout sit stand fall slide spin juggle knit sew shave brush wash iron sweep mop
      build break fix melt freeze burn shoot hide search chase escape pray vote marry sail drive ride
      skip crawl kneel bow salute bite lick sniff snore tickle wrestle box fence golf bowl row hike camp
      paddle balance stretch meditate`,
    adj: `big small tall short fat thin hot cold wet dry fast slow happy sad angry scared tired sleepy
      hungry sick rich poor old young new loud quiet bright dark heavy light soft hard sharp round
      square tiny giant hairy bald fancy dirty clean broken empty full sticky spicy sweet sour
      frozen invisible shiny fluffy spooky lazy brave shy crazy rusty upside_down striped dotted`,
    acronym: `NASA FBI CIA USA UK EU UN DNA CEO DJ TV PC GPS ATM UFO VIP SOS BBQ DIY LOL OMG WIFI USB
      PDF IQ ID AI VR NBA NFL MVP RIP ASAP FAQ`,
    other: `hot_dog ice_cream french_fries birthday_cake fire_truck police_car roller_coaster hot_air_balloon
      shooting_star solar_system black_hole time_machine treasure_chest message_in_a_bottle
      paper_airplane traffic_light swimming_pool washing_machine teddy_bear jack_in_the_box
      haunted_house magic_wand crystal_ball spider_web bubble_bath sand_castle tug_of_war
      hide_and_seek high_five belly_flop brain_freeze couch_potato night_owl early_bird
      piggy_bank pinky_promise cold_shoulder piece_of_cake raining_cats_and_dogs`
  },
  zh: {
    noun: `苹果 香蕉 西瓜 葡萄 草莓 橙子 菠萝 柠檬 胡萝卜 土豆 西红柿 蘑菇 披萨 汉堡 面条 饺子 包子 月饼 蛋糕 鸡蛋 面包 米饭
      猫 狗 鱼 鸟 马 牛 猪 羊 鸡 鸭 兔子 老鼠 青蛙 蛇 乌龟 狮子 老虎 熊猫 狼 狐狸 猴子 长颈鹿 大象 斑马 企鹅
      猫头鹰 鲨鱼 鲸鱼 章鱼 螃蟹 蜗牛 蜘蛛 蜜蜂 蝴蝶 蚂蚁 恐龙 龙 独角兽 鬼 机器人 外星人 僵尸 巫师 海盗 忍者
      骑士 公主 国王 小丑 房子 城堡 帐篷 桥 塔 灯塔 学校 医院 金字塔 风车 长城 汽车 公交车 火车 飞机 船
      自行车 摩托车 火箭 直升机 潜水艇 拖拉机 滑板 树 花 仙人掌 叶子 山 火山 岛 海滩 河 瀑布 云 彩虹 太阳 月亮
      星星 地球 龙卷风 闪电 雪人 雪花 火 冰 沙漠 森林 山洞 椅子 桌子 床 台灯 时钟 门 窗户 钥匙 锁 镜子 马桶
      沙发 梯子 雨伞 蜡烛 手机 电脑 键盘 相机 电视 吉他 钢琴 鼓 小提琴 话筒 耳机 书 铅笔 剪刀 书包 眼镜 帽子
      皇冠 鞋子 袜子 手套 围巾 裙子 领带 戒指 项链 球 风筝 气球 拼图 骰子 剑 盾 弓 箭 锤子 铲子 斧头 锚 磁铁
      电池 牙刷 肥皂 毛巾 水桶 扫帚 篮子 瓶子 杯子 叉子 勺子 刀 盘子 碗 锅 茶壶 筷子 牙齿 眼睛 鼻子 耳朵 手 脚
      心 大脑 骷髅 胡子 地图 指南针 地球仪 旗子 奖杯 奖牌 礼物 信封 硬币 钱包 红包 灯笼 鞭炮`,
    verb: `跑步 跳 游泳 飞 爬 跳舞 唱歌 哭 笑 睡觉 吃 喝 做饭 读书 写字 画画 扔 接 踢 打拳 推 拉 挖 钓鱼 滑雪
      冲浪 打喷嚏 打哈欠 挥手 拍手 拥抱 亲吻 眨眼 喊 坐 站 摔倒 转圈 刮胡子 刷牙 洗澡 扫地 修理 融化 结冰 燃烧
      射击 躲藏 追 逃跑 祈祷 结婚 开车 骑马 爬行 跪 鞠躬 敬礼 咬 舔 闻 打呼噜 挠痒 摔跤 划船 爬山 露营 伸懒腰
      冥想 打太极 包饺子 放风筝`,
    adj: `大 小 高 矮 胖 瘦 热 冷 湿 干 快 慢 开心 难过 生气 害怕 累 困 饿 生病 有钱 穷 老 年轻 新 吵 安静 亮 暗 重
      轻 软 硬 尖 圆 方 巨大 毛茸茸 秃头 脏 干净 坏了 空 满 黏 辣 甜 酸 冻住 隐形 闪亮 吓人 懒 勇敢 害羞 疯狂 生锈`,
    acronym: `NBA CEO DNA WIFI GPS ATM UFO VIP SOS DIY KTV MV PPT APP AI VR USB PDF IQ ID QQ`,
    other: `热狗 冰淇淋 薯条 生日蛋糕 消防车 警车 过山车 热气球 流星 太阳系 黑洞 时光机 宝箱 纸飞机 红绿灯
      游泳池 洗衣机 泰迪熊 鬼屋 魔法棒 水晶球 蜘蛛网 沙堡 拔河 捉迷藏 击掌 存钱罐 拉钩 画蛇添足 对牛弹琴
      守株待兔 井底之蛙 亡羊补牢 狐假虎威 一石二鸟 掩耳盗铃 龙舟 舞狮`
  },
  vi: {
    noun: `táo chuối dưa_hấu nho dâu cam dứa chanh cà_rốt khoai_tây cà_chua nấm pizza bánh_mì phở bánh_chưng
      bánh_xèo xôi bánh_kem trứng cơm mèo chó cá chim ngựa bò heo cừu gà vịt thỏ chuột ếch rắn rùa sư_tử hổ
      gấu sói cáo khỉ hươu_cao_cổ voi ngựa_vằn chim_cánh_cụt cú_mèo cá_mập cá_voi bạch_tuộc cua ốc_sên nhện ong
      bướm kiến khủng_long rồng kỳ_lân con_ma rô_bốt người_ngoài_hành_tinh xác_sống phù_thủy cướp_biển ninja
      hiệp_sĩ công_chúa nhà_vua chú_hề ngôi_nhà lâu_đài cái_lều cây_cầu tòa_tháp ngọn_hải_đăng trường_học
      bệnh_viện kim_tự_tháp cối_xay_gió ô_tô xe_buýt tàu_hỏa máy_bay thuyền xe_đạp xe_máy tên_lửa trực_thăng
      tàu_ngầm máy_cày ván_trượt cây hoa xương_rồng chiếc_lá núi núi_lửa hòn_đảo bãi_biển dòng_sông thác_nước
      đám_mây cầu_vồng mặt_trời mặt_trăng ngôi_sao trái_đất lốc_xoáy tia_chớp người_tuyết bông_tuyết lửa
      nước_đá sa_mạc khu_rừng hang_động cái_ghế cái_bàn cái_giường đèn đồng_hồ cánh_cửa cửa_sổ chìa_khóa ổ_khóa
      cái_gương bồn_cầu ghế_sô_pha cái_thang cái_ô cây_nến điện_thoại máy_tính bàn_phím máy_ảnh ti_vi đàn_ghi_ta
      đàn_piano cái_trống đàn_vĩ_cầm micro tai_nghe quyển_sách bút_chì cái_kéo ba_lô kính mũ vương_miện đôi_giày
      tất găng_tay khăn_quàng váy cà_vạt nhẫn vòng_cổ quả_bóng con_diều bóng_bay xúc_xắc thanh_kiếm cái_khiên
      cung mũi_tên cái_búa cái_xẻng cái_rìu mỏ_neo nam_châm pin bàn_chải_đánh_răng xà_phòng khăn_tắm cái_xô
      cái_chổi cái_giỏ cái_chai cái_cốc cái_nĩa cái_thìa con_dao cái_đĩa cái_bát cái_chảo ấm_trà đôi_đũa răng
      mắt mũi tai bàn_tay bàn_chân trái_tim bộ_não bộ_xương bộ_râu bản_đồ la_bàn quả_địa_cầu lá_cờ cúp huy_chương
      món_quà phong_bì đồng_xu cái_ví nón_lá áo_dài đèn_lồng bao_lì_xì`,
    verb: `chạy nhảy bơi bay leo nhảy_múa hát khóc cười ngủ ăn uống nấu_ăn đọc_sách viết vẽ ném bắt đá đấm đẩy kéo
      đào câu_cá trượt_tuyết lướt_sóng hắt_hơi ngáp vẫy_tay vỗ_tay ôm hôn nháy_mắt hét ngồi đứng ngã xoay_tròn
      cạo_râu đánh_răng tắm quét_nhà sửa tan_chảy đóng_băng cháy bắn trốn đuổi chạy_trốn cầu_nguyện kết_hôn
      lái_xe cưỡi_ngựa bò quỳ cúi_chào chào_cờ cắn liếm ngửi ngáy cù_lét vật chèo_thuyền leo_núi cắm_trại
      vươn_vai thiền gói_bánh_chưng thả_diều`,
    adj: `to nhỏ cao thấp béo gầy nóng lạnh ướt khô nhanh chậm vui buồn tức_giận sợ_hãi mệt buồn_ngủ đói ốm giàu
      nghèo già trẻ mới ồn yên_tĩnh sáng tối nặng nhẹ mềm cứng nhọn tròn vuông khổng_lồ tí_hon lông_lá hói bẩn
      sạch hỏng trống đầy dính cay ngọt chua đông_cứng tàng_hình lấp_lánh đáng_sợ lười dũng_cảm nhút_nhát
      điên_rồ gỉ_sét lộn_ngược`,
    acronym: `UBND THPT HLV CLB ĐH BHYT CMND TP VN ATM GPS UFO VIP SOS DIY AI USB PDF IQ CEO DNA WIFI`,
    other: `xúc_xích kem khoai_tây_chiên bánh_sinh_nhật xe_cứu_hỏa xe_cảnh_sát tàu_lượn khinh_khí_cầu sao_băng
      hệ_mặt_trời hố_đen cỗ_máy_thời_gian rương_báu máy_bay_giấy đèn_giao_thông bể_bơi máy_giặt gấu_bông
      nhà_ma đũa_phép quả_cầu_pha_lê mạng_nhện lâu_đài_cát kéo_co trốn_tìm đập_tay heo_đất móc_ngoéo
      múa_lân ăn_cháo_đá_bát nước_đổ_đầu_vịt đầu_voi_đuôi_chuột ếch_ngồi_đáy_giếng`
  }
};

const cache = new Map<string, string[]>();
/** Every word of `language` with any of `tags`, spaces restored. */
export function wordsFor(language: Language, tags: WordTag[]) {
  const key = `${language}:${[...tags].sort().join(',')}`;
  let list = cache.get(key);
  if (!list) {
    const bank = BANKS[language] ?? BANKS.en;
    const set = new Set<string>();
    for (const tag of tags) for (const word of (bank[tag] ?? '').split(/\s+/)) if (word) set.add(word.replace(/_/g, ' '));
    list = [...set];
    cache.set(key, list);
  }
  return list;
}

/** `count` different random words, avoiding `used` when the bank allows. */
export function pickWords(language: Language, tags: WordTag[], count: number, used: Set<string>) {
  const all = wordsFor(language, tags.length ? tags : ['noun']);
  const fresh = all.filter((word) => !used.has(word));
  const pool = [...(fresh.length >= count ? fresh : all)];
  const picked: string[] = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}

/** Characters as the player sees them (code points, so astral characters count once). */
export const chars = (word: string) => [...word];

/** For comparing guesses: case, spacing, underscores and accents don't matter. */
export function normalize(text: string) {
  return text.replace(/_/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Levenshtein distance, capped early (only "close" vs "not close" matters). */
export function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
