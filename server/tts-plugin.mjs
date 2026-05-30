/**
 * Vite dev 插件：POST /api/tts → 转发到 TTS 服务。
 *
 * 自动识别三种 provider，按 OPENAI_BASE_URL 切：
 *   - 含 "minimaxi"     → MiniMax 海螺 T2A v2（30+ 种语言真人音）
 *   - 含 "siliconflow"  → 硅基流动 CosyVoice2（zh/yue/en/ja/ko）
 *   - 其他              → OpenAI 风格（gpt-4o-mini-tts / tts-1）
 *
 * 入参 body: { text, lang, timbre }
 *   timbre ∈ female-bright / female-soft / female-mature / male-bright / male-mid / male-deep / merchant
 *
 * .env：
 *   OPENAI_API_KEY      必填
 *   OPENAI_BASE_URL     例如 https://api.minimaxi.com / https://api.siliconflow.cn
 *   MINIMAX_GROUP_ID    用 minimax 时必填
 *   OPENAI_TTS_MODEL    可选；不写按 provider 选默认
 *   OPENAI_TTS_VOICE    可选；强制指定 voice，覆盖 timbre 自动映射
 */

// ============ voice 配置形态 ============
// 字符串 = 直接 voice_id；对象 = 带 pitch/speed 调节（让"老"听起来真的老）
// MiniMax 没专门的 elderly voice，靠 pitch -3 / speed 0.9 把成年 voice 听感往老压

// ============ OpenAI 风格 voice ============
const VOICE_BY_TIMBRE_OPENAI = {
  'female-junior': 'shimmer',
  'female-young':  'nova',
  'female-old':    'alloy',
  'male-junior':   'fable',
  'male-young':    'echo',
  'male-old':      'onyx',
}
const MERCHANT_VOICE_OPENAI = 'alloy'

// ============ 硅基流动 CosyVoice2 ============
const COSY_MODEL = 'FunAudioLLM/CosyVoice2-0.5B'
const VOICE_BY_TIMBRE_COSY = {
  'female-junior': `${COSY_MODEL}:anna`,
  'female-young':  `${COSY_MODEL}:claire`,
  'female-old':    `${COSY_MODEL}:diana`,
  'male-junior':   `${COSY_MODEL}:david`,
  'male-young':    `${COSY_MODEL}:alex`,
  'male-old':      `${COSY_MODEL}:benjamin`,
}
const MERCHANT_VOICE_COSY = `${COSY_MODEL}:bella`

// ============ MiniMax 海螺 ============
// 用户指定的 6 个 voice_id（含成熟度差异已内嵌在 voice 本身，不再额外调 pitch/speed）
const VOICE_BY_TIMBRE_MINIMAX = {
  'female-junior': { voice_id: 'lovely_girl',                              speed: 1, pitch: 0 }, // 萌萌女童
  'male-junior':   { voice_id: 'cute_boy',                                 speed: 1, pitch: 0 }, // 可爱男童
  'female-young':  { voice_id: 'Chinese (Mandarin)_Warm_Bestie',           speed: 1, pitch: 0 }, // 温暖闺蜜
  'male-young':    { voice_id: 'male-qn-qingse',                           speed: 1, pitch: 0 }, // 青涩青年
  'female-old':    { voice_id: 'Chinese (Mandarin)_Kind-hearted_Elder',    speed: 1, pitch: 0 }, // 花甲奶奶
  'male-old':      { voice_id: 'Chinese (Mandarin)_Humorous_Elder',        speed: 1, pitch: 0 }, // 搞笑大爷
}
const MERCHANT_VOICE_MINIMAX = { voice_id: 'audiobook_female_2', speed: 1, pitch: 0 }

// ============ instructions（仅 OpenAI gpt-4o-mini-tts 支持） ============
const INSTRUCTIONS_BY_LANG = {
  'th-TH': 'Speak warmly and politely like a friendly Thai market vendor; soft, smiling tone.',
  'vi-VN': 'Speak like a friendly Vietnamese street market vendor in Hanoi: warm, casual.',
  'tr-TR': 'Speak like a chatty Istanbul Grand Bazaar shopkeeper: warm, slightly playful.',
  'ja-JP': 'Speak politely and softly like a Kyoto market shopkeeper: gentle, respectful.',
  'ko-KR': 'Speak like a friendly Seoul Dongdaemun market ajumma: warm, lively, casual.',
  'id-ID': 'Speak like a relaxed Bali Ubud market vendor: warm, friendly.',
  'ar-SA': 'Speak warmly like a friendly Middle Eastern souk merchant: inviting, conversational.',
  'hi-IN': 'Speak warmly like a friendly Indian bazaar shopkeeper: lively, conversational.',
  'es-ES': 'Speak like a cheerful Spanish market vendor: warm, expressive, casual.',
  'es-MX': 'Speak like a friendly Mexican market vendor: warm, expressive, with a smile.',
  'pt-BR': 'Speak like a relaxed friendly Brazilian street vendor: warm, smiling, casual.',
  'fr-FR': 'Speak like a friendly Parisian flea-market seller: casual, warm, slightly playful.',
  'it-IT': 'Speak like an animated Italian market vendor: warm, expressive.',
  'de-DE': 'Speak like a friendly German Christmas market vendor: warm, polite.',
  'ru-RU': 'Speak like a warm friendly Russian market vendor: conversational.',
  'en-US': 'Speak like a friendly American flea market seller: casual, warm, conversational.',
  'en-GB': 'Speak like a friendly British market trader: warm, casual, slightly cheeky.',
  'zh-CN': '用熟人聊天的语气，自然亲切，像朋友之间在市集逛摊位讨价还价。',
  'yue-HK': '用粤语口语，像香港旺角夜市老板的语气，亲切地道。',
}
const DEFAULT_INSTRUCTIONS =
  'Speak in a warm, friendly, natural conversational tone — like a local market vendor.'

// ============ MiniMax language_boost 映射（按官方文档 40 语言） ============
const LANG_TO_MINIMAX_BOOST = {
  'th-TH': 'Thai',
  'vi-VN': 'Vietnamese',
  'tr-TR': 'Turkish',
  'ja-JP': 'Japanese',
  'ko-KR': 'Korean',
  'id-ID': 'Indonesian',
  'ms-MY': 'Malay',
  'fil-PH': 'Filipino',     // 仅 speech-2.6+/-2.8 支持，speech-02 系列不支持
  'ar-SA': 'Arabic',
  'ar-AE': 'Arabic',
  'ar-EG': 'Arabic',
  'ar-MA': 'Arabic',
  'hi-IN': 'Hindi',
  'es-ES': 'Spanish',
  'es-MX': 'Spanish',
  'es-PE': 'Spanish',
  'pt-BR': 'Portuguese',
  'fr-FR': 'French',
  'it-IT': 'Italian',
  'de-DE': 'German',
  'el-GR': 'Greek',
  'ru-RU': 'Russian',
  'en-US': 'English',
  'en-GB': 'English',
  'zh-CN': 'Chinese',
  'yue-HK': 'Chinese,Yue',
}

// ============ helpers ============

function detectProvider(baseUrl) {
  if (/minimaxi/i.test(baseUrl)) return 'minimax'
  if (/siliconflow/i.test(baseUrl)) return 'cosy'
  return 'openai'
}

function pickVoice(timbre, provider) {
  if (process.env.OPENAI_TTS_VOICE) return process.env.OPENAI_TTS_VOICE
  if (provider === 'minimax') {
    if (timbre === 'merchant') return MERCHANT_VOICE_MINIMAX
    return VOICE_BY_TIMBRE_MINIMAX[timbre] || VOICE_BY_TIMBRE_MINIMAX['female-young']
  }
  if (provider === 'cosy') {
    if (timbre === 'merchant') return MERCHANT_VOICE_COSY
    return VOICE_BY_TIMBRE_COSY[timbre] || VOICE_BY_TIMBRE_COSY['female-young']
  }
  if (timbre === 'merchant') return MERCHANT_VOICE_OPENAI
  return VOICE_BY_TIMBRE_OPENAI[timbre] || VOICE_BY_TIMBRE_OPENAI['female-young']
}

/** 拆出实际的 voice_id；处理 string / { voice_id, pitch, speed } 两种形态 */
function unwrapVoice(v) {
  if (!v) return { voice_id: '', pitch: 0, speed: 1 }
  if (typeof v === 'string') return { voice_id: v, pitch: 0, speed: 1 }
  return { voice_id: v.voice_id, pitch: v.pitch ?? 0, speed: v.speed ?? 1 }
}

function pickModel(provider) {
  if (process.env.OPENAI_TTS_MODEL) return process.env.OPENAI_TTS_MODEL
  if (provider === 'minimax') return 'speech-2.8-turbo'   // 最新，覆盖全 40 语言
  if (provider === 'cosy') return COSY_MODEL
  return 'gpt-4o-mini-tts'
}

function pickInstructions(lang) {
  if (INSTRUCTIONS_BY_LANG[lang]) return INSTRUCTIONS_BY_LANG[lang]
  const base = String(lang || '').split('-')[0].toLowerCase()
  const hit = Object.keys(INSTRUCTIONS_BY_LANG).find((k) => k.toLowerCase().startsWith(base + '-'))
  return hit ? INSTRUCTIONS_BY_LANG[hit] : DEFAULT_INSTRUCTIONS
}

function pickLanguageBoost(lang) {
  if (LANG_TO_MINIMAX_BOOST[lang]) return LANG_TO_MINIMAX_BOOST[lang]
  const base = String(lang || '').split('-')[0].toLowerCase()
  const hit = Object.keys(LANG_TO_MINIMAX_BOOST).find((k) => k.toLowerCase().startsWith(base + '-'))
  return hit ? LANG_TO_MINIMAX_BOOST[hit] : 'auto'
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => {
      if (!raw) return resolve({})
      try { resolve(JSON.parse(raw)) } catch (e) { reject(e) }
    })
    req.on('error', reject)
  })
}

// ============ 各 provider 的实际请求 ============

async function callMinimax({ baseUrl, apiKey, model, voice, text, lang }) {
  const groupId = process.env.MINIMAX_GROUP_ID
  const v = unwrapVoice(voice)
  const payload = {
    model,
    text,
    stream: false,
    voice_setting: { voice_id: v.voice_id, speed: v.speed, vol: 1, pitch: v.pitch },
    audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
    language_boost: pickLanguageBoost(lang),
  }

  // 候选 base：用户配的 + 备用北京节点（文档明示的 backup）
  // 主出口连不上 → 自动用 api-bj
  const candidates = [
    baseUrl,
    'https://api-bj.minimaxi.com',
    'https://api.minimaxi.com',
  ].filter((u, i, arr) => u && arr.indexOf(u) === i)  // 去重

  let lastErr = null
  for (const base of candidates) {
    const url = groupId
      ? `${base}/v1/t2a_v2?GroupId=${encodeURIComponent(groupId)}`
      : `${base}/v1/t2a_v2`
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await upstream.json().catch(() => null)
      if (!upstream.ok || !data?.data?.audio) {
        const code = data?.base_resp?.status_code ?? upstream.status
        const msg = data?.base_resp?.status_msg ?? JSON.stringify(data || {}).slice(0, 300)
        // 业务错误（401/422 之类）就别 fallback，立刻抛
        throw new Error(`minimax tts ${code}: ${msg}`)
      }
      if (base !== baseUrl) {
        console.log('[tts] minimax fallback 命中 →', base)
      }
      return Buffer.from(data.data.audio, 'hex')
    } catch (err) {
      lastErr = err
      const isNetworkErr = /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|EHOSTUNREACH/.test(String(err))
      if (!isNetworkErr) throw err  // 业务错直接抛
      console.warn('[tts] minimax 连不上', base, '→ 尝试下一个')
    }
  }
  throw lastErr || new Error('minimax 所有候选地址都连不上')
}

async function callOpenAICompat({ baseUrl, apiKey, model, voice, text, lang, useInstructions }) {
  const url = `${baseUrl}/v1/audio/speech`
  const v = unwrapVoice(voice)
  const payload = {
    model,
    input: text,
    voice: v.voice_id,
    response_format: 'mp3',
  }
  if (useInstructions) payload.instructions = pickInstructions(lang)
  const upstream = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '')
    throw new Error(`tts ${upstream.status}: ${errText.slice(0, 300)}`)
  }
  return Buffer.from(await upstream.arrayBuffer())
}

// ============ 主插件 ============

export default function ttsPlugin() {
  return {
    name: 'haggle-tts-proxy',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res, next) => {
        if (req.method !== 'POST') return next()

        const apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'OPENAI_API_KEY 未配置' }))
          return
        }

        let body
        try { body = await readJsonBody(req) } catch {
          res.statusCode = 400; res.end('invalid json'); return
        }

        const text = String(body.text || '').slice(0, 2000)
        const lang = String(body.lang || 'en-US')
        const timbre = String(body.timbre || 'female-young')
        if (!text) { res.statusCode = 400; res.end('missing text'); return }

        const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com').replace(/\/+$/, '')
        const provider = detectProvider(baseUrl)
        const voice = pickVoice(timbre, provider)
        const model = pickModel(provider)

        try {
          let buf
          if (provider === 'minimax') {
            buf = await callMinimax({ baseUrl, apiKey, model, voice, text, lang })
          } else {
            buf = await callOpenAICompat({
              baseUrl, apiKey, model, voice, text, lang,
              useInstructions: provider === 'openai' && /gpt-4o.*tts/i.test(model),
            })
          }
          res.statusCode = 200
          res.setHeader('Content-Type', 'audio/mpeg')
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader('Content-Length', buf.length)
          res.end(buf)
        } catch (err) {
          const msg = String(err && err.message || err)
          const voiceId = unwrapVoice(voice).voice_id
          console.error('[tts]', provider, model, voiceId, '→', msg)
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'tts failed', provider, model, voice: voiceId, detail: msg }))
        }
      })
    },
  }
}
