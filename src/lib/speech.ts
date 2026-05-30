/**
 * TTS / STT 封装。
 *
 * TTS provider 通过 .env 的 VITE_TTS_PROVIDER 切换：
 *   - 'native' (默认) ：浏览器原生 SpeechSynthesis，免费、机械音
 *   - 'elevenlabs' / 'openai' / 'azure' ：走后端代理（VITE_TTS_PROXY），
 *     音频以 audio/mpeg blob 返回。代理由你自己的后端实现，避免在前端暴露 key。
 *
 * 接入提示：
 *   1. ElevenLabs multilingual_v2 模型：泰/越/土/日/韩/阿拉伯都很真人
 *   2. OpenAI gpt-4o-mini-tts：可用 instructions 控语气，例如「用泰国市集老板娘的语气」
 *   3. Azure Neural Voice：覆盖最广、价格稳定
 *
 * STT 仍只用浏览器原生 SpeechRecognition；想接 Whisper 等可以另起一个文件。
 */

// ============ TTS 公共接口 ============

export interface SpeakHandle {
  done: Promise<void>
  cancel: () => void
}

type Provider = 'native' | 'elevenlabs' | 'openai' | 'azure'

const PROVIDER: Provider =
  ((import.meta as any).env?.VITE_TTS_PROVIDER as Provider) || 'native'

const PROXY = (import.meta as any).env?.VITE_TTS_PROXY || '/api/tts'

export function isTtsSupported(): boolean {
  if (PROVIDER !== 'native') return true
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function ensureVoicesLoaded(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (PROVIDER !== 'native' || !('speechSynthesis' in window)) {
      resolve([])
      return
    }
    const got = window.speechSynthesis.getVoices()
    if (got.length > 0) {
      resolve(got)
      return
    }
    const handler = () => {
      const list = window.speechSynthesis.getVoices()
      if (list.length > 0) {
        window.speechSynthesis.removeEventListener('voiceschanged', handler)
        resolve(list)
      }
    }
    window.speechSynthesis.addEventListener('voiceschanged', handler)
    setTimeout(() => {
      window.speechSynthesis.removeEventListener('voiceschanged', handler)
      resolve(window.speechSynthesis.getVoices())
    }, timeoutMs)
  })
}

export function hasVoiceFor(lang: string): boolean {
  // 第三方 provider 默认认为支持所有语言
  if (PROVIDER !== 'native') return true
  if (!('speechSynthesis' in window)) return false
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return true
  const base = lang.split('-')[0].toLowerCase()
  return voices.some((v) => v.lang === lang || v.lang.toLowerCase().startsWith(base))
}

export function speak(text: string, lang: string, opts?: { rate?: number; pitch?: number; timbre?: string }): SpeakHandle {
  if (PROVIDER === 'native') return speakNative(text, lang, opts)
  return speakViaProxy(text, lang, opts?.timbre)
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel() } catch { /* noop */ }
  }
  currentProxyAudio?.pause()
  currentProxyAudio = null
}

// ============ 实现：浏览器原生 ============

function speakNative(
  text: string,
  lang: string,
  opts?: { rate?: number; pitch?: number }
): SpeakHandle {
  if (!('speechSynthesis' in window)) {
    return { done: Promise.resolve(), cancel: () => {} }
  }
  window.speechSynthesis.cancel()

  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = lang
  utter.rate = opts?.rate ?? 0.95
  utter.pitch = opts?.pitch ?? 1

  const voices = window.speechSynthesis.getVoices()
  const base = lang.split('-')[0].toLowerCase()
  const exact = voices.find((v) => v.lang === lang)
  const loose = voices.find((v) => v.lang.toLowerCase().startsWith(base))
  if (exact || loose) utter.voice = exact || loose!

  const done = new Promise<void>((resolve) => {
    utter.onend = () => resolve()
    utter.onerror = () => resolve()
  })

  window.speechSynthesis.speak(utter)
  return {
    done,
    cancel: () => {
      try { window.speechSynthesis.cancel() } catch { /* noop */ }
    }
  }
}

// ============ 实现：后端代理（ElevenLabs / OpenAI / Azure） ============

let currentProxyAudio: HTMLAudioElement | null = null

function speakViaProxy(text: string, lang: string, timbre?: string): SpeakHandle {
  let cancelled = false
  const done = (async () => {
    try {
      const res = await fetch(PROXY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, provider: PROVIDER, timbre })
      })
      if (!res.ok) {
        const errBody = await res.text().catch(() => '')
        throw new Error(`TTS ${res.status}: ${errBody.slice(0, 200)}`)
      }
      const blob = await res.blob()
      if (cancelled) return
      if (blob.size < 100) {
        // 上游返回的不是音频（可能是 JSON 错误）
        const text = await blob.text().catch(() => '')
        throw new Error('TTS 返回非音频: ' + text.slice(0, 200))
      }
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      currentProxyAudio = audio
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve()
        audio.onerror = () => reject(new Error('音频播放失败'))
        audio.play().catch((err) => reject(err))
      })
      URL.revokeObjectURL(url)
    } catch (err) {
      console.warn('[tts proxy] 失败：', err)
      // 派发错误事件，UI 层（ShowToMerchant / ScriptActions）可以监听
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hagglo:tts-error', {
          detail: { message: String(err && (err as any).message || err) }
        }))
      }
    }
  })()
  return {
    done,
    cancel: () => {
      cancelled = true
      currentProxyAudio?.pause()
      currentProxyAudio = null
    }
  }
}

// ============ STT（与原来一致，未改） ============

type SR = typeof window.SpeechRecognition extends undefined ? any : any

export interface RecognitionHandle {
  stop: () => void
}

export interface RecognitionCallbacks {
  onInterim?: (text: string) => void
  onFinal?: (text: string) => void
  onError?: (err: string) => void
  onEnd?: () => void
}

export function isRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
}

export function startRecognition(lang: string, cb: RecognitionCallbacks): RecognitionHandle | null {
  const Ctor: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  if (!Ctor) {
    cb.onError?.('您的浏览器不支持语音识别，请用 Chrome / Edge / 新版 Safari')
    return null
  }
  const rec: SR = new Ctor()
  rec.lang = lang
  rec.continuous = true
  rec.interimResults = true

  rec.onresult = (event: any) => {
    let interim = ''
    let final = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i]
      if (res.isFinal) final += res[0].transcript
      else interim += res[0].transcript
    }
    if (final) cb.onFinal?.(final.trim())
    if (interim) cb.onInterim?.(interim.trim())
  }
  rec.onerror = (e: any) => cb.onError?.(e.error || '识别错误')
  rec.onend = () => cb.onEnd?.()

  try {
    rec.start()
  } catch (err: any) {
    cb.onError?.(err?.message || '无法启动识别')
    return null
  }

  return {
    stop: () => {
      try { rec.stop() } catch { /* noop */ }
    }
  }
}
