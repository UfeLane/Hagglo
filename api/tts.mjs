/**
 * Vercel Serverless Function: POST /api/tts
 * 与 dev 插件 server/tts-plugin.mjs 行为一致；自动识别 OpenAI / MiniMax / 硅基流动 provider。
 *
 * 入参 body: { text, lang, timbre }
 * 返回: audio/mpeg 二进制；失败返回 JSON { error, provider, model, voice, detail }
 *
 * 在 Vercel 项目 Settings → Environment Variables 配置：
 *   OPENAI_API_KEY      (必填)
 *   OPENAI_BASE_URL     例如 https://api.minimaxi.com / https://api.siliconflow.cn
 *   MINIMAX_GROUP_ID    用 minimax 时必填
 *   OPENAI_TTS_MODEL    可选
 *   OPENAI_TTS_VOICE    可选
 */

// ============ voice 映射 ============
const VOICE_BY_TIMBRE_OPENAI = {
  'female-junior': 'shimmer',
  'female-young':  'nova',
  'female-old':    'alloy',
  'male-junior':   'fable',
  'male-young':    'echo',
  'male-old':      'onyx',
}
const MERCHANT_VOICE_OPENAI = 'alloy'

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

const VOICE_BY_TIMBRE_MINIMAX = {
  'female-junior': { voice_id: 'lovely_girl',                              speed: 1, pitch: 0 },
  'male-junior':   { voice_id: 'cute_boy',                                 speed: 1, pitch: 0 },
  'female-young':  { voice_id: 'Chinese (Mandarin)_Warm_Bestie',           speed: 1, pitch: 0 },
  'male-young':    { voice_id: 'male-qn-qingse',                           speed: 1, pitch: 0 },
  'female-old':    { voice_id: 'Chinese (Mandarin)_Kind-hearted_Elder',    speed: 1, pitch: 0 },
  'male-old':      { voice_id: 'Chinese (Mandarin)_Humorous_Elder',        speed: 1, pitch: 0 },
}
const MERCHANT_VOICE_MINIMAX = { voice_id: 'audiobook_female_2', speed: 1, pitch: 0 }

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

const LANG_TO_MINIMAX_BOOST = {
  'th-TH': 'Thai', 'vi-VN': 'Vietnamese', 'tr-TR': 'Turkish',
  'ja-JP': 'Japanese', 'ko-KR': 'Korean', 'id-ID': 'Indonesian',
  'ms-MY': 'Malay', 'fil-PH': 'Filipino',
  'ar-SA': 'Arabic', 'ar-AE': 'Arabic', 'ar-EG': 'Arabic', 'ar-MA': 'Arabic',
  'hi-IN': 'Hindi',
  'es-ES': 'Spanish', 'es-MX': 'Spanish', 'es-PE': 'Spanish',
  'pt-BR': 'Portuguese', 'fr-FR': 'French', 'it-IT': 'Italian', 'de-DE': 'German',
  'el-GR': 'Greek', 'ru-RU': 'Russian',
  'en-US': 'English', 'en-GB': 'English',
  'zh-CN': 'Chinese', 'yue-HK': 'Chinese,Yue',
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

function unwrapVoice(v) {
  if (!v) return { voice_id: '', pitch: 0, speed: 1 }
  if (typeof v === 'string') return { voice_id: v, pitch: 0, speed: 1 }
  return { voice_id: v.voice_id, pitch: v.pitch ?? 0, speed: v.speed ?? 1 }
}

function pickModel(provider) {
  if (process.env.OPENAI_TTS_MODEL) return process.env.OPENAI_TTS_MODEL
  if (provider === 'minimax') return 'speech-2.8-turbo'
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

// ============ provider 调用 ============
async function callMinimax({ baseUrl, apiKey, model, voice, text, lang }) {
  const groupId = process.env.MINIMAX_GROUP_ID
  const v = unwrapVoice(voice)
  const payload = {
    model, text, stream: false,
    voice_setting: { voice_id: v.voice_id, speed: v.speed, vol: 1, pitch: v.pitch },
    audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
    language_boost: pickLanguageBoost(lang),
  }

  const candidates = [
    baseUrl,
    'https://api-bj.minimaxi.com',
    'https://api.minimaxi.com',
  ].filter((u, i, arr) => u && arr.indexOf(u) === i)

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
        throw new Error(`minimax tts ${code}: ${msg}`)
      }
      return Buffer.from(data.data.audio, 'hex')
    } catch (err) {
      lastErr = err
      const isNetworkErr = /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|EHOSTUNREACH/.test(String(err))
      if (!isNetworkErr) throw err
      console.warn('[tts] minimax 连不上', base, '→ 尝试下一个')
    }
  }
  throw lastErr || new Error('minimax 所有候选地址都连不上')
}

async function callOpenAICompat({ baseUrl, apiKey, model, voice, text, lang, useInstructions }) {
  const url = `${baseUrl}/v1/audio/speech`
  const v = unwrapVoice(voice)
  const payload = { model, input: text, voice: v.voice_id, response_format: 'mp3' }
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

// ============ Vercel handler ============
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    res.status(500).json({ error: 'OPENAI_API_KEY 未配置' })
    return
  }

  const body = req.body || {}
  const text = String(body.text || '').slice(0, 2000)
  const lang = String(body.lang || 'en-US')
  const timbre = String(body.timbre || 'female-young')
  if (!text) {
    res.status(400).json({ error: 'missing text' })
    return
  }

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
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Length', buf.length)
    res.status(200).send(buf)
  } catch (err) {
    const msg = String(err && err.message || err)
    const voiceId = unwrapVoice(voice).voice_id
    console.error('[tts]', provider, model, voiceId, '→', msg)
    res.status(502).json({ error: 'tts failed', provider, model, voice: voiceId, detail: msg })
  }
}
