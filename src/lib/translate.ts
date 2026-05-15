/**
 * 翻译 + 话术生成接口（当前为 stub）。
 *
 * 真实部署时把 translate / generateScripts / simulateMerchantSpeech 内部换成
 * 你的后端/Claude/GPT/DeepL 即可，调用方接口不动。
 *
 * 调试期：返回 mock 数据，让 UI 流程可以走通。
 */

/** 语气标签 */
export type ToneTag = '强硬' | '试探' | '让步' | '客套' | '不耐烦' | '友好'

export const TONE_META: Record<ToneTag, { emoji: string; color: string; bg: string; hint: string }> = {
  强硬:   { emoji: '🛡️', color: '#A63117', bg: '#FAEAE5', hint: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
  试探:   { emoji: '🤔', color: '#BF9A2C', bg: '#FBF6DC', hint: '在观察你出价上限，可以先停顿不接话，让他先松口' },
  让步:   { emoji: '🤝', color: '#6A8C37', bg: '#EBF2DC', hint: '价格在松动，再坚持一下大概率成交' },
  客套:   { emoji: '🙂', color: '#6A8C37', bg: '#EBF2DC', hint: '常规招呼，回个礼貌寒暄继续推进' },
  不耐烦: { emoji: '😤', color: '#A63117', bg: '#FAEAE5', hint: '快到底线，可以摆出转身走的姿态再观察' },
  友好:   { emoji: '😄', color: '#6A8C37', bg: '#EBF2DC', hint: '关系不错，软磨可成；提"我下次还来"很有效' }
}

export interface TranslateResult {
  source: string   // 原文
  target: string   // 译文
  fromLang: string // 源语言 BCP-47
  toLang: string   // 目标语言 BCP-47
}

/** 听筒识别 + 翻译 + 语气检测三合一结果 */
export interface InboundResult {
  original: string   // 摊主原话（当地语言）
  translation: string // 中文翻译
  tone: ToneTag       // 检测到的语气
  toneNote: string    // 给用户的策略提示
  fromLang: string    // 源语言 BCP-47
}

export interface ScriptItem {
  id: string
  th: string       // 当地语言原文
  cn: string       // 中文意思
}

/**
 * 把对方说的话翻译成中文。
 * 真实实现：POST 到翻译/LLM API，取 detectedLang + translation。
 */
export async function translateInbound(text: string, fromLang: string): Promise<TranslateResult> {
  await delay(400)
  const mock = guessTranslate(text)
  return { source: text, target: mock, fromLang, toLang: 'zh-CN' }
}

/**
 * 模拟「听筒识别 + 翻译 + 判断语气」全流程。
 *
 * 真实实现思路：
 *   1. MediaRecorder / getUserMedia 录一段音频 blob
 *   2. POST 给云端 ASR（Whisper / 阿里云 / 腾讯云）拿原文
 *   3. POST 给翻译 API 拿中文
 *   4. 把原文 + 上下文喂给 Claude / GPT，让它分类 ToneTag 并给一句策略
 *   5. 返回 InboundResult
 *
 * 现在：从一组贴近真实的样本里随机挑一条，让 UI 体验完整跑通。
 */
export async function simulateMerchantSpeech(ctx: { langCode: string }): Promise<InboundResult> {
  await delay(900) // 假装在识别
  const pool = INBOUND_SAMPLES[langKey(ctx.langCode)] || INBOUND_SAMPLES.default
  const sample = pool[Math.floor(Math.random() * pool.length)]
  return { ...sample, fromLang: ctx.langCode }
}

/**
 * 根据当前砍价上下文，生成 3 句当地语言话术。
 * 真实实现：把场景 + 商品 + 价格 + 上一轮对方原话 喂给 Claude / GPT。
 */
export async function generateScripts(ctx: {
  countryLang: string
  item: string
  askPrice: string
  targetPrice?: string
  scene: string
  lastInbound?: string
}): Promise<ScriptItem[]> {
  await delay(500)

  const lang = ctx.countryLang
  if (lang.startsWith('th')) {
    return [
      { id: 'g1', th: '250 บาท ได้ไหมครับ จ่ายสดเลย', cn: '250铢可以吗？我付现金' },
      { id: 'g2', th: 'พอดีเงินไม่พอครับ มีของแถมไหม', cn: '我钱不够，有小礼物送吗？' },
      { id: 'g3', th: 'ขอลองอีกรอบนะครับ ราคาดีๆหน่อย', cn: '我再看看，给个好价钱吧' }
    ]
  }
  if (lang.startsWith('vi')) {
    return [
      { id: 'g1', th: '250 nghìn được không anh? Em trả tiền mặt luôn', cn: '25万越南盾可以吗？我直接付现' },
      { id: 'g2', th: 'Em không đủ tiền, có quà tặng kèm không?', cn: '我钱不够，有送的礼物吗？' },
      { id: 'g3', th: 'Anh giảm thêm chút nữa đi, em mua hai cái', cn: '再便宜点吧，我买两件' }
    ]
  }
  if (lang.startsWith('tr')) {
    return [
      { id: 'g1', th: '250 lira olur mu? Nakit ödüyorum', cn: '250 里拉可以吗？我付现金' },
      { id: 'g2', th: 'Param yetmiyor, hediye var mı?', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: 'Biraz daha indirim yapın, iki tane alıyorum', cn: '再便宜点吧，我买两件' }
    ]
  }
  if (lang.startsWith('ja')) {
    return [
      { id: 'g1', th: 'もう少し安くなりませんか？現金で払います', cn: '能再便宜一点吗？我付现金' },
      { id: 'g2', th: 'お金足りないので、おまけありますか？', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: '二つ買うので値引きしてもらえますか？', cn: '我买两个，能打折吗？' }
    ]
  }
  if (lang.startsWith('ko')) {
    return [
      { id: 'g1', th: '조금만 깎아 주세요. 현금으로 낼게요', cn: '稍微便宜点吧，我付现金' },
      { id: 'g2', th: '돈이 부족한데 사은품 있어요?', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: '두 개 사면 더 싸게 해주세요', cn: '买两个能便宜点吗？' }
    ]
  }
  return [
    { id: 'g1', th: 'Can you make it a bit cheaper? I will pay cash', cn: '能便宜点吗？我付现金' },
    { id: 'g2', th: 'My budget is limited. Any small gift?', cn: '我预算有限，有赠品吗？' },
    { id: 'g3', th: 'I will buy two if you give me a better price', cn: '价格好的话我买两件' }
  ]
}

// ---------- helpers ----------

function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms))
}

function guessTranslate(s: string): string {
  const m = s.match(/(\d+)/)
  if (m) return `摊主说：最低${m[1]}，不能再少了`
  if (s.length < 6) return '摊主：可以再聊'
  return '摊主刚说了一段话，建议复述确认价格'
}

function langKey(lang: string): string {
  return lang.split('-')[0].toLowerCase()
}

// 模拟样本库：覆盖砍价里最常见的几种语气
type SimSample = Omit<InboundResult, 'fromLang'>

const INBOUND_SAMPLES: Record<string, SimSample[]> = {
  th: [
    { original: 'ไม่ได้ครับ ราคาเต็มเสื้อ 350 บาท', translation: '不行哦，这件衣服满价 350 铢',                    tone: '强硬',   toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'ลดได้แค่ 280 บาท พอแล้ว',           translation: '只能让到 280 铢，到顶了',                       tone: '让步',   toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'คุณให้ราคาเท่าไหร่ครับ',             translation: '那你想出多少？',                                tone: '试探',   toneNote: '在观察你出价上限，可以先停顿不接话，让他先松口' },
    { original: 'สวัสดีครับ ลองดูเสื้อก่อนนะ',         translation: '你好，先看看衣服吧',                            tone: '客套',   toneNote: '常规招呼，回个礼貌寒暄继续推进' },
    { original: 'เอาก็เอา ไม่เอาก็ตามใจครับ',          translation: '要就要，不要就算了',                            tone: '不耐烦', toneNote: '快到底线，可以摆出转身走的姿态再观察' },
    { original: 'ซื้อสองตัวลด 50 ก็ได้ครับ',           translation: '买两件就给你减 50',                             tone: '友好',   toneNote: '关系不错，软磨可成；提"我下次还来"很有效' }
  ],
  vi: [
    { original: 'Không bớt được đâu, giá đó là rẻ rồi',     translation: '不能再便宜了，这价格已经很低', tone: '强硬',   toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'Thôi 280 nghìn đi, lấy luôn',              translation: '那就 28 万吧，立刻拿走',         tone: '让步',   toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'Em định trả bao nhiêu?',                    translation: '你想出多少？',                  tone: '试探',   toneNote: '在观察你出价上限，可以先停顿不接话' }
  ],
  tr: [
    { original: 'Olmaz, son fiyat 350',           translation: '不行，最后价格 350',  tone: '强硬', toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'Tamam 280 olsun, alıyor musun?', translation: '好吧 280，买不买？',  tone: '让步', toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'Sen ne kadar veriyorsun?',       translation: '那你想出多少？',      tone: '试探', toneNote: '在观察你出价上限，可以先停顿不接话' }
  ],
  default: [
    { original: 'Sorry, fixed price', translation: '抱歉，价格不能改',     tone: '强硬', toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'OK 280 last price',  translation: '好吧，280 最后价',     tone: '让步', toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'How much you pay?',  translation: '那你想出多少？',       tone: '试探', toneNote: '在观察你出价上限，可以先停顿不接话' }
  ]
}
