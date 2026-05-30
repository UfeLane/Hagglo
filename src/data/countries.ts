/**
 * 国家 → 语言/货币/示例 数据。
 *
 * langCode 是 BCP-47 格式，给浏览器的 SpeechSynthesis 和 SpeechRecognition 用。
 * example* 字段用于全应用的 placeholder / 默认值，让用户切国家时所有文案同步。
 * cultureTip 用于：
 *   - 显示给用户的"本地砍价文化要点"（Setup 页底部 + Bargain 开场白）
 *   - 接 LLM 时作为 system prompt 的一部分
 */
export interface CountryOption {
  code: string
  name: string
  flag: string
  langCode: string
  langName: string
  currency: string
  currencyName: string
  /** 地图初始中心点 */
  center: { lat: number; lng: number }
  /** 示例：商品名（Setup 页 itemInput 默认值） */
  exampleItem: string
  /** 示例：摊位描述/市场地名（marketInput 默认值） */
  sampleCity: string
  /** 示例：摊位补充（marketNote placeholder） */
  exampleStallNote: string
  /** 示例：老板要价（askPrice 默认值） */
  exampleAskPrice: string
  /** 示例：用户中文回复（自定义回复 placeholder） */
  exampleHaggleLine: string
  /** 当地砍价文化要点，1-2 句 */
  cultureTip: string
}

export const COUNTRIES: CountryOption[] = [
  {
    code: 'TH', name: '泰国', flag: '🇹🇭', langCode: 'th-TH', langName: '泰语',
    currency: '฿', currencyName: '泰铢',
    center: { lat: 13.7563, lng: 100.5018 },
    exampleItem: '棉麻上衣',
    sampleCity: '曼谷夜市',
    exampleStallNote: '入口左边第三家银饰摊',
    exampleAskPrice: '350',
    exampleHaggleLine: '再便宜50铢就买',
    cultureTip: '泰国人讲礼貌，句尾加 ครับ/ค่ะ；态度软但坚持，微笑能拿到更好的价。'
  },
  {
    code: 'VN', name: '越南', flag: '🇻🇳', langCode: 'vi-VN', langName: '越南语',
    currency: '₫', currencyName: '越南盾',
    center: { lat: 21.0285, lng: 105.8542 },
    exampleItem: '越南斗笠',
    sampleCity: '河内老街市场',
    exampleStallNote: '还剑湖东岸第二家纪念品店',
    exampleAskPrice: '200000',
    exampleHaggleLine: '再便宜2万越南盾就买',
    cultureTip: '越南摊主开价常是2-3倍，砍到一半起步；态度坚定但带笑，付现金更容易让步。'
  },
  {
    code: 'TR', name: '土耳其', flag: '🇹🇷', langCode: 'tr-TR', langName: '土耳其语',
    currency: '₺', currencyName: '里拉',
    center: { lat: 41.0082, lng: 28.9784 },
    exampleItem: '土耳其茶杯组',
    sampleCity: '伊斯坦布尔大巴扎',
    exampleStallNote: '大巴扎南门第二条巷的瓷器店',
    exampleAskPrice: '250',
    exampleHaggleLine: '再便宜30里拉就买',
    cultureTip: '土耳其人喜欢聊家常，先寒暄再砍价；接受敬茶但不被绑架；可砍到3折。'
  },
  {
    code: 'JP', name: '日本', flag: '🇯🇵', langCode: 'ja-JP', langName: '日语',
    currency: '¥', currencyName: '日元',
    center: { lat: 35.0116, lng: 135.7681 },
    exampleItem: '京都和扇',
    sampleCity: '京都锦市场',
    exampleStallNote: '锦市场西口第二家',
    exampleAskPrice: '3000',
    exampleHaggleLine: '再便宜500日元就买',
    cultureTip: '日本正规店几乎不砍价，跳蚤市场/古董市场/部分免税店可砍5-15%；语气恭敬，"少しだけ"含蓄表达。'
  },
  {
    code: 'KR', name: '韩国', flag: '🇰🇷', langCode: 'ko-KR', langName: '韩语',
    currency: '₩', currencyName: '韩元',
    center: { lat: 37.5665, lng: 126.9780 },
    exampleItem: '韩国传统香囊',
    sampleCity: '首尔东大门',
    exampleStallNote: '东大门 DDP 北侧第二排',
    exampleAskPrice: '30000',
    exampleHaggleLine: '再便宜5000韩元就买',
    cultureTip: '韩国传统市场可砍10-25%，现金支付优惠；态度要柔，多次回头光顾老板会让步。'
  },
  {
    code: 'ID', name: '印度尼西亚', flag: '🇮🇩', langCode: 'id-ID', langName: '印尼语',
    currency: 'Rp', currencyName: '印尼盾',
    center: { lat: -8.5069, lng: 115.2625 },
    exampleItem: '巴厘岛蜡染披肩',
    sampleCity: '巴厘岛乌布市场',
    exampleStallNote: '乌布市场入口处银器摊',
    exampleAskPrice: '200000',
    exampleHaggleLine: '再便宜5万盾就买',
    cultureTip: '巴厘岛开价常是3-5倍，可砍到1/4；微笑是最有力的工具，假装走开常奏效。'
  },
  {
    code: 'MY', name: '马来西亚', flag: '🇲🇾', langCode: 'ms-MY', langName: '马来语',
    currency: 'RM', currencyName: '林吉特',
    center: { lat: 3.1390, lng: 101.6869 },
    exampleItem: '锡器小摆件',
    sampleCity: '吉隆坡茨厂街',
    exampleStallNote: '茨厂街中段招牌写"龙"字的摊',
    exampleAskPrice: '80',
    exampleHaggleLine: '再便宜10林吉特就买',
    cultureTip: '马来西亚开价1.5-2倍，可砍到6-7折；说一句"boleh kurang?"很有效。'
  },
  {
    code: 'PH', name: '菲律宾', flag: '🇵🇭', langCode: 'fil-PH', langName: '菲律宾语',
    currency: '₱', currencyName: '比索',
    center: { lat: 14.5995, lng: 120.9842 },
    exampleItem: '椰子木餐具',
    sampleCity: '马尼拉拼布伊夜市',
    exampleStallNote: '拼布伊夜市第三排手工艺摊',
    exampleAskPrice: '500',
    exampleHaggleLine: '再便宜100比索就买',
    cultureTip: '菲律宾砍价友好，"sale mode"是常态；批量买容易优惠，可砍2-3成。'
  },
  {
    code: 'IN', name: '印度', flag: '🇮🇳', langCode: 'hi-IN', langName: '印地语',
    currency: '₹', currencyName: '卢比',
    center: { lat: 28.6139, lng: 77.2090 },
    exampleItem: '印度披肩',
    sampleCity: '德里月光集市',
    exampleStallNote: '月光集市 Khari Baoli 路口左转第一家',
    exampleAskPrice: '800',
    exampleHaggleLine: '再便宜100卢比就买',
    cultureTip: '印度开价 3-5 倍，砍到一半甚至更低；可以连续讨价、假装离开非常有效。'
  },
  {
    code: 'AE', name: '阿联酋', flag: '🇦🇪', langCode: 'ar-AE', langName: '阿拉伯语',
    currency: 'AED', currencyName: '迪拉姆',
    center: { lat: 25.2048, lng: 55.2708 },
    exampleItem: '阿拉伯香料',
    sampleCity: '迪拜黄金市场',
    exampleStallNote: '黄金市场北门附近的香料摊',
    exampleAskPrice: '100',
    exampleHaggleLine: '再便宜20迪拉姆就买',
    cultureTip: '黄金按克定价不能砍，工艺费可以；其他纪念品可砍2-4成；现金 + 批量更容易让步。'
  },
  {
    code: 'EG', name: '埃及', flag: '🇪🇬', langCode: 'ar-EG', langName: '阿拉伯语',
    currency: 'E£', currencyName: '埃及镑',
    center: { lat: 30.0444, lng: 31.2357 },
    exampleItem: '香水玻璃瓶',
    sampleCity: '开罗汗哈利利集市',
    exampleStallNote: '汗哈利利市场西口手工艺摊',
    exampleAskPrice: '200',
    exampleHaggleLine: '再便宜50埃及镑就买',
    cultureTip: '埃及开价非常高（5-10 倍），砍到 1/5 起步；耐心和幽默感很重要。'
  },
  {
    code: 'MA', name: '摩洛哥', flag: '🇲🇦', langCode: 'ar-MA', langName: '阿拉伯语',
    currency: 'DH', currencyName: '迪拉姆',
    center: { lat: 31.6295, lng: -7.9811 },
    exampleItem: '摩洛哥皮包',
    sampleCity: '马拉喀什麦地那',
    exampleStallNote: '麦地那中央广场北侧皮具区',
    exampleAskPrice: '400',
    exampleHaggleLine: '再便宜50迪拉姆就买',
    cultureTip: '摩洛哥砍价是仪式，喝薄荷茶不代表必须买；开价 3-4 倍；走开是最强武器。'
  },
  {
    code: 'IT', name: '意大利', flag: '🇮🇹', langCode: 'it-IT', langName: '意大利语',
    currency: '€', currencyName: '欧元',
    center: { lat: 43.7696, lng: 11.2558 },
    exampleItem: '佛罗伦萨皮件',
    sampleCity: '佛罗伦萨中央市场',
    exampleStallNote: '中央市场二楼皮具区第一排',
    exampleAskPrice: '60',
    exampleHaggleLine: '再便宜10欧元就买',
    cultureTip: '意大利市场可砍 5-15%，正规店几乎不砍；批量买、现金有效。'
  },
  {
    code: 'FR', name: '法国', flag: '🇫🇷', langCode: 'fr-FR', langName: '法语',
    currency: '€', currencyName: '欧元',
    center: { lat: 48.8566, lng: 2.3522 },
    exampleItem: '巴黎跳蚤市场古玩',
    sampleCity: '巴黎跳蚤市场',
    exampleStallNote: '圣图安跳蚤市场 Vernaison 廊',
    exampleAskPrice: '80',
    exampleHaggleLine: '再便宜10欧元就买',
    cultureTip: '法国除跳蚤市场外极少砍价；跳蚤市场可砍 10-30%；态度礼貌且坚定。'
  },
  {
    code: 'ES', name: '西班牙', flag: '🇪🇸', langCode: 'es-ES', langName: '西班牙语',
    currency: '€', currencyName: '欧元',
    center: { lat: 41.3851, lng: 2.1734 },
    exampleItem: '西班牙橄榄油礼盒',
    sampleCity: '巴塞罗那波盖利亚市场',
    exampleStallNote: '波盖利亚市场中央走道香料摊',
    exampleAskPrice: '25',
    exampleHaggleLine: '再便宜3欧元就买',
    cultureTip: '西班牙食品市场不太砍价；纪念品店可砍 5-15%，热情寒暄有助于成交。'
  },
  {
    code: 'GR', name: '希腊', flag: '🇬🇷', langCode: 'el-GR', langName: '希腊语',
    currency: '€', currencyName: '欧元',
    center: { lat: 37.9838, lng: 23.7275 },
    exampleItem: '希腊橄榄手工艺',
    sampleCity: '雅典普拉卡老城',
    exampleStallNote: '普拉卡老城阶梯巷木雕摊',
    exampleAskPrice: '30',
    exampleHaggleLine: '再便宜5欧元就买',
    cultureTip: '希腊小幅砍价（5-15%）；现金有效；多家比价是关键。'
  },
  {
    code: 'MX', name: '墨西哥', flag: '🇲🇽', langCode: 'es-MX', langName: '西班牙语',
    currency: '$', currencyName: '比索',
    center: { lat: 19.4326, lng: -99.1332 },
    exampleItem: '墨西哥手工银饰',
    sampleCity: '墨西哥城拉古尼利亚市场',
    exampleStallNote: '拉古尼利亚市场 D 区银饰摊',
    exampleAskPrice: '800',
    exampleHaggleLine: '再便宜100比索就买',
    cultureTip: '墨西哥可砍 30-50%；幽默和尊重并重，西语简单一句拉近距离。'
  },
  {
    code: 'PE', name: '秘鲁', flag: '🇵🇪', langCode: 'es-PE', langName: '西班牙语',
    currency: 'S/', currencyName: '索尔',
    center: { lat: -13.5319, lng: -71.9675 },
    exampleItem: '羊驼围巾',
    sampleCity: '库斯科圣佩德罗市场',
    exampleStallNote: '圣佩德罗市场北门羊驼制品摊',
    exampleAskPrice: '80',
    exampleHaggleLine: '再便宜10索尔就买',
    cultureTip: '秘鲁可砍 20-40%，高原市场更友好；耐心 + 微笑 + 简单西语问候很有用。'
  },
  {
    code: 'HKMO', name: '中国港澳', flag: '🇭🇰', langCode: 'yue-HK', langName: '粤语',
    currency: 'HK$', currencyName: '港币',
    center: { lat: 22.3193, lng: 114.1694 },
    exampleItem: '街市手信',
    sampleCity: '旺角女人街 / 澳门大三巴',
    exampleStallNote: '旺角女人街中段，或澳门议事亭前地手信店',
    exampleAskPrice: '180',
    exampleHaggleLine: '平啲啦老板，俾150我得唔得呀',
    cultureTip: '港澳街市/夜市可砍 1-3 成；用粤语「平啲啦」「平到几多」拉关系，付现 + 多买更易让步；正规商场基本不砍。'
  }
]

export function getCountryByCode(code: string): CountryOption | undefined {
  return COUNTRIES.find((c) => c.code === code)
}

export const DEFAULT_COUNTRY = COUNTRIES[0]
