/**
 * 翻译 + 话术生成。
 *
 * 走 /api/llm（vite dev 插件 → OpenAI 兼容网关），关键三件事都喂给 LLM：
 *   - generateScripts        生成"我"该怎么回的当地话
 *   - simulateMerchantSpeech 让 LLM 扮演摊主，按当地语种说一句
 *   - translateInbound       把当地语翻译成中文
 *
 * 任何一步失败（网络 / key / 模型）都会降级到 fallback mock，
 * 保证 UI 永远不会被卡死。降级时会在 console 打 [llm] 警告。
 */

/** 语气标签 */
export type ToneTag = '强硬' | '试探' | '让步' | '客套' | '不耐烦' | '友好'

const TONE_LIST: ToneTag[] = ['强硬', '试探', '让步', '客套', '不耐烦', '友好']

export const TONE_META: Record<ToneTag, { emoji: string; color: string; bg: string; hint: string }> = {
  // 强硬 / 不耐烦：砖红 + 浅砖红底（design token: --tone-tough）
  强硬:   { emoji: '🛡️', color: '#A63117', bg: '#F6EAE7', hint: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
  不耐烦: { emoji: '😤', color: '#A63117', bg: '#F6EAE7', hint: '快到底线，可以摆出转身走的姿态再观察' },
  // 让步 / 友好：明金 + 浅金底（design token: --tone-concession）
  让步:   { emoji: '🤝', color: '#BF9A2C', bg: '#FBF8ED', hint: '价格在松动，再坚持一下大概率成交' },
  友好:   { emoji: '😄', color: '#BF9A2C', bg: '#FBF8ED', hint: '关系不错，软磨可成；提"我下次还来"很有效' },
  // 试探：深金（中性观察态）
  试探:   { emoji: '🤔', color: '#BF9A2C', bg: '#FBF8ED', hint: '在观察你出价上限，可以先停顿不接话，让他先松口' },
  // 客套：橄榄绿（友好寒暄）
  客套:   { emoji: '🙂', color: '#6A8C37', bg: '#EBF2DC', hint: '常规招呼，回个礼貌寒暄继续推进' },
}

export interface TranslateResult {
  source: string
  target: string
  fromLang: string
  toLang: string
}

export interface InboundResult {
  original: string
  translation: string
  tone: ToneTag
  toneNote: string
  fromLang: string
}

export interface ScriptItem {
  id: string
  th: string   // 字段名沿用历史，实为"当地语言原文"
  cn: string   // 中文意思
}

// ============ LLM 调用封装 ============

const LLM_URL = '/api/llm'

interface ChatMsg { role: 'system' | 'user' | 'assistant'; content: string }

async function callLLM(messages: ChatMsg[], opts?: { temperature?: number; jsonMode?: boolean }): Promise<string> {
  const body: any = { messages, temperature: opts?.temperature ?? 0.7 }
  if (opts?.jsonMode) body.response_format = { type: 'json_object' }

  const res = await fetch(LLM_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    throw new Error(`llm ${res.status}: ${t.slice(0, 200)}`)
  }
  const data = await res.json()
  return String(data?.content || '')
}

function tryParseJSON<T = any>(s: string): T | null {
  // LLM 偶尔在 json 外面包一层 ```json ... ``` 或前后白字
  const cleaned = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  try { return JSON.parse(cleaned) as T } catch { /* fallthrough */ }
  // 尝试抓出第一段 {...} 或 [...]
  const m = cleaned.match(/[\[{][\s\S]*[\]}]/)
  if (m) {
    try { return JSON.parse(m[0]) as T } catch { /* noop */ }
  }
  return null
}

// ============ 1. 翻译 ============

export async function translateInbound(text: string, fromLang: string): Promise<TranslateResult> {
  try {
    const sys = '你是一个砍价场景的同声翻译。把用户给你的当地语言原话翻译成自然口语化的简体中文，只返回译文本身，不要加引号、解释或前缀。'
    const out = await callLLM([
      { role: 'system', content: sys },
      { role: 'user', content: `源语言 BCP-47: ${fromLang}\n原文：${text}` },
    ], { temperature: 0.2 })
    const target = out.trim().replace(/^["「『]|["」』]$/g, '')
    return { source: text, target: target || guessTranslate(text), fromLang, toLang: 'zh-CN' }
  } catch (err) {
    console.warn('[llm] translateInbound 降级 mock:', err)
    return { source: text, target: guessTranslate(text), fromLang, toLang: 'zh-CN' }
  }
}

// ============ 2. 摊主模拟 ============

export async function simulateMerchantSpeech(ctx: {
  langCode: string
  langName?: string
  item?: string
  askPrice?: string
  targetPrice?: string
  scene?: string
  lastUser?: string   // 上一轮用户说的话（可选）
}): Promise<InboundResult> {
  try {
    const sys = `你扮演一名${ctx.langName || ctx.langCode}地区的摊主，正在和外国游客砍价。请按 JSON 返回一句你（摊主）此刻的回话，必须满足：
- "original" 字段：用纯正的当地语言（${ctx.langCode}），口语自然，不超过 25 个词
- "translation" 字段：上面那句话的简体中文意思
- "tone" 字段：必须是这 6 个之一：强硬 / 试探 / 让步 / 客套 / 不耐烦 / 友好
- "toneNote" 字段：给中文用户的一句话策略提示，10-20 字之内
不要有除 JSON 以外的内容，不要 markdown，不要前后白字。`

    const userCtx = [
      ctx.item ? `商品：${ctx.item}` : '',
      ctx.askPrice ? `摊主标价：${ctx.askPrice}` : '',
      ctx.targetPrice ? `游客目标价：${ctx.targetPrice}` : '',
      ctx.scene ? `场景：${ctx.scene}` : '',
      ctx.lastUser ? `游客刚说：${ctx.lastUser}` : '游客刚问了价格 / 想砍价',
      '请基于上述场景给出摊主此刻一句自然的回应。',
    ].filter(Boolean).join('\n')

    const raw = await callLLM([
      { role: 'system', content: sys },
      { role: 'user', content: userCtx },
    ], { temperature: 0.85, jsonMode: true })

    const j = tryParseJSON<any>(raw)
    if (j && typeof j.original === 'string' && typeof j.translation === 'string') {
      const tone = (TONE_LIST as string[]).includes(j.tone) ? (j.tone as ToneTag) : '试探'
      return {
        original: j.original.trim(),
        translation: j.translation.trim(),
        tone,
        toneNote: String(j.toneNote || TONE_META[tone].hint).trim(),
        fromLang: ctx.langCode,
      }
    }
    throw new Error('llm 返回非预期 JSON: ' + raw.slice(0, 120))
  } catch (err) {
    console.warn('[llm] simulateMerchantSpeech 降级 mock:', err)
    const pool = INBOUND_SAMPLES[langKey(ctx.langCode)] || INBOUND_SAMPLES.default
    const sample = pool[Math.floor(Math.random() * pool.length)]
    return { ...sample, fromLang: ctx.langCode }
  }
}

// ============ 3. 话术生成 ============

let __scriptIdSeq = 0

export async function generateScripts(ctx: {
  countryLang: string
  countryLangName?: string
  item: string
  askPrice: string
  targetPrice?: string
  scene: string
  lastInbound?: string
}): Promise<ScriptItem[]> {
  try {
    const sys = `你是一个砍价话术教练。请按 JSON 返回一个数组，长度 3，元素结构 { "local": "...", "cn": "..." }，分别给游客 3 句"接下来该怎么说"的备选话术：
- "local"：用 ${ctx.countryLangName || ctx.countryLang} 的纯正口语写，自然、礼貌但有立场，长度 8-25 词
- "cn"：上面那句的简体中文意思
不要 markdown，不要解释，只返回 JSON 数组本身（外层可包在 {"scripts": [...]} 里也行）。`

    const userCtx = [
      `目标语言（BCP-47）：${ctx.countryLang}`,
      ctx.item ? `商品：${ctx.item}` : '',
      ctx.askPrice ? `摊主标价：${ctx.askPrice}` : '',
      ctx.targetPrice ? `游客目标价：${ctx.targetPrice}` : '',
      ctx.scene ? `场景：${ctx.scene}` : '',
      ctx.lastInbound ? `摊主刚说：${ctx.lastInbound}` : '现在是开场白阶段，游客刚走到摊位。',
      '请生成 3 条不同策略的回话（例如：开价试探 / 找筹码压价 / 假装走开）。',
    ].filter(Boolean).join('\n')

    const raw = await callLLM([
      { role: 'system', content: sys },
      { role: 'user', content: userCtx },
    ], { temperature: 0.8, jsonMode: true })

    const j = tryParseJSON<any>(raw)
    let arr: any[] | null = null
    if (Array.isArray(j)) arr = j
    else if (j && Array.isArray(j.scripts)) arr = j.scripts
    else if (j && Array.isArray(j.items)) arr = j.items

    if (arr && arr.length > 0) {
      return arr.slice(0, 3).map((it: any) => ({
        id: `g${++__scriptIdSeq}`,
        th: String(it.local || it.th || it.text || '').trim(),
        cn: String(it.cn || it.zh || it.translation || '').trim(),
      })).filter((x) => x.th && x.cn)
    }
    throw new Error('llm 话术 JSON 解析失败: ' + raw.slice(0, 120))
  } catch (err) {
    console.warn('[llm] generateScripts 降级 mock:', err)
    return fallbackScripts(ctx.countryLang)
  }
}

// ============ helpers / mock 兜底 ============

function langKey(lang: string): string {
  return lang.split('-')[0].toLowerCase()
}

function guessTranslate(s: string): string {
  const m = s.match(/(\d+)/)
  if (m) return `摊主说：最低${m[1]}，不能再少了`
  if (s.length < 6) return '摊主：可以再聊'
  return '摊主刚说了一段话，建议复述确认价格'
}

function fallbackScripts(lang: string): ScriptItem[] {
  const k = langKey(lang)
  const map: Record<string, ScriptItem[]> = {
    th: [
      { id: 'g1', th: '250 บาท ได้ไหมครับ จ่ายสดเลย', cn: '250铢可以吗？我付现金' },
      { id: 'g2', th: 'พอดีเงินไม่พอครับ มีของแถมไหม', cn: '我钱不够，有小礼物送吗？' },
      { id: 'g3', th: 'ขอลองอีกรอบนะครับ ราคาดีๆหน่อย', cn: '我再看看，给个好价钱吧' },
    ],
    vi: [
      { id: 'g1', th: '250 nghìn được không anh? Em trả tiền mặt luôn', cn: '25万越南盾可以吗？我直接付现' },
      { id: 'g2', th: 'Em không đủ tiền, có quà tặng kèm không?', cn: '我钱不够，有送的礼物吗？' },
      { id: 'g3', th: 'Anh giảm thêm chút nữa đi, em mua hai cái', cn: '再便宜点吧，我买两件' },
    ],
    tr: [
      { id: 'g1', th: '250 lira olur mu? Nakit ödüyorum', cn: '250 里拉可以吗？我付现金' },
      { id: 'g2', th: 'Param yetmiyor, hediye var mı?', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: 'Biraz daha indirim yapın, iki tane alıyorum', cn: '再便宜点吧，我买两件' },
    ],
    ja: [
      { id: 'g1', th: 'もう少し安くなりませんか？現金で払います', cn: '能再便宜一点吗？我付现金' },
      { id: 'g2', th: 'お金足りないので、おまけありますか？', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: '二つ買うので値引きしてもらえますか？', cn: '我买两个，能打折吗？' },
    ],
    ko: [
      { id: 'g1', th: '조금만 깎아 주세요. 현금으로 낼게요', cn: '稍微便宜点吧，我付现金' },
      { id: 'g2', th: '돈이 부족한데 사은품 있어요?', cn: '我钱不够，有赠品吗？' },
      { id: 'g3', th: '두 개 사면 더 싸게 해주세요', cn: '买两个能便宜点吗？' },
    ],
    yue: [
      { id: 'g1', th: '老板平啲啦，俾150蚊得唔得呀？', cn: '老板便宜点吧，给150块行不行？' },
      { id: 'g2', th: '我畀现金，仲买多件，再平啲啦', cn: '我付现金，再多买一件，再便宜点吧' },
      { id: 'g3', th: '我谂下先啦，价钱好啲我即刻要', cn: '我考虑一下，价格合适马上就要' },
    ],
  }
  if (map[k]) return map[k]
  return [
    { id: 'g1', th: 'Can you make it a bit cheaper? I will pay cash', cn: '能便宜点吗？我付现金' },
    { id: 'g2', th: 'My budget is limited. Any small gift?', cn: '我预算有限，有赠品吗？' },
    { id: 'g3', th: 'I will buy two if you give me a better price', cn: '价格好的话我买两件' },
  ]
}

// 摊主回复 fallback 样本（按语种）—— LLM 失败才用
type SimSample = Omit<InboundResult, 'fromLang'>

const INBOUND_SAMPLES: Record<string, SimSample[]> = {
  th: [
    { original: 'ไม่ได้ครับ ราคาเต็มเสื้อ 350 บาท', translation: '不行哦，这件衣服满价 350 铢',                    tone: '强硬',   toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'ลดได้แค่ 280 บาท พอแล้ว',           translation: '只能让到 280 铢，到顶了',                       tone: '让步',   toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'คุณให้ราคาเท่าไหร่ครับ',             translation: '那你想出多少？',                                tone: '试探',   toneNote: '在观察你出价上限，可以先停顿不接话，让他先松口' },
    { original: 'สวัสดีครับ ลองดูเสื้อก่อนนะ',         translation: '你好，先看看衣服吧',                            tone: '客套',   toneNote: '常规招呼，回个礼貌寒暄继续推进' },
  ],
  vi: [
    { original: 'Không bớt được đâu, giá đó là rẻ rồi', translation: '不能再便宜了，这价格已经很低', tone: '强硬', toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'Thôi 280 nghìn đi, lấy luôn',          translation: '那就 28 万吧，立刻拿走',         tone: '让步', toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'Em định trả bao nhiêu?',                translation: '你想出多少？',                  tone: '试探', toneNote: '在观察你出价上限，可以先停顿不接话' },
  ],
  tr: [
    { original: 'Olmaz, son fiyat 350',           translation: '不行，最后价格 350',  tone: '强硬', toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'Tamam 280 olsun, alıyor musun?', translation: '好吧 280，买不买？',  tone: '让步', toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'Sen ne kadar veriyorsun?',       translation: '那你想出多少？',      tone: '试探', toneNote: '在观察你出价上限，可以先停顿不接话' },
  ],
  ja: [
    { original: 'すみません、これは定価販売なんです', translation: '抱歉，这个是定价不打折的',     tone: '强硬', toneNote: '日本商家少砍价，建议买两件试试' },
    { original: '少しだけならお値引きできますよ',    translation: '稍微让一点是可以的',           tone: '让步', toneNote: '已经松口，再坚持一下' },
    { original: 'おいくらでお考えですか？',          translation: '您想出多少呢？',               tone: '试探', toneNote: '在试你的底，先别报价' },
  ],
  ko: [
    { original: '안 돼요, 이 가격이 최저예요', translation: '不行，这是最低价了',     tone: '强硬', toneNote: '态度硬，拿出筹码再压价' },
    { original: '그럼 5천 원만 빼드릴게요',  translation: '那就给你减 5000 韩元',  tone: '让步', toneNote: '已经在让，再坚持' },
    { original: '얼마면 사실 거예요?',       translation: '那你想多少买？',         tone: '试探', toneNote: '别先开口，等他出新价' },
  ],
  yue: [
    { original: '冇得平啦，呢个价好抵啦',     translation: '不能再便宜了，这价已经很划算', tone: '强硬', toneNote: '态度硬，可以拿现金/多买做筹码' },
    { original: '咁畀你平10蚊啦，唔好再讲价', translation: '那便宜你 10 块，别再砍了',     tone: '让步', toneNote: '已经松动，再坚持一点' },
    { original: '你心水价几多呀？',           translation: '你心里的价是多少？',           tone: '试探', toneNote: '他在试你底，先别报价' },
  ],
  default: [
    { original: 'Sorry, fixed price', translation: '抱歉，价格不能改',     tone: '强硬', toneNote: '态度坚决，建议拿出"买两件/付现金"等筹码再压价' },
    { original: 'OK 280 last price',  translation: '好吧，280 最后价',     tone: '让步', toneNote: '价格在松动，再坚持一下大概率成交' },
    { original: 'How much you pay?',  translation: '那你想出多少？',       tone: '试探', toneNote: '在观察你出价上限，可以先停顿不接话' },
  ],
}
