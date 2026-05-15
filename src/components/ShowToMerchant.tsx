import { useEffect, useState } from 'react'
import {
  ensureVoicesLoaded,
  hasVoiceFor,
  isTtsSupported,
  speak,
  stopSpeaking
} from '../lib/speech'
import { showToast } from '../lib/toast'

interface ShowToMerchantProps {
  text: string
  translation: string
  lang: string
  langName: string
  onClose: () => void
}

/**
 * 全屏"给摊主看"模式：超大字号显示当地语言原文，下方小一号是中文，
 * 内置一个超大的 🔊 圆形按钮，方便夜市嘈杂时直接播放给摊主听。
 *
 * 设计要点：
 * - 整页可点关闭（除按钮区），减少手势成本
 * - 字号自动收缩，适配长文
 * - 顶部有提示"请摊主看这里 →"，让摊主知道是给他看的
 */
export default function ShowToMerchant({
  text,
  translation,
  lang,
  langName,
  onClose
}: ShowToMerchantProps) {
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    ensureVoicesLoaded()
    return () => stopSpeaking()
  }, [])

  const handlePlay = async () => {
    if (playing) {
      stopSpeaking()
      setPlaying(false)
      return
    }
    if (!isTtsSupported()) {
      showToast('当前浏览器不支持语音播放', { type: 'warn' })
      return
    }
    await ensureVoicesLoaded()
    if (!hasVoiceFor(lang)) {
      showToast(`没装${langName}语音 · 已用中文兜底朗读`, { type: 'warn' })
      setPlaying(true)
      const h = speak(translation, 'zh-CN')
      await h.done
      setPlaying(false)
      return
    }
    setPlaying(true)
    const h = speak(text, lang)
    await h.done
    setPlaying(false)
  }

  // 字数越多字号越小，适配横屏夜市
  const fontSize =
    text.length <= 20 ? 'text-[40px] leading-[1.25]'
    : text.length <= 40 ? 'text-[32px] leading-[1.3]'
    : 'text-[26px] leading-[1.35]'

  return (
    <div
      className="fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col bg-grad-card"
      onClick={onClose}
    >
      {/* 顶部提示 */}
      <div className="flex items-center justify-between px-5 pt-5">
        <span
          className="bg-action px-3 py-1 text-xs font-medium text-white animate-pulse"
          style={{ borderRadius: 9999 }}
        >
          👋 请摊主看这里
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="text-2xl leading-none text-ink-tertiary"
          aria-label="关闭"
        >
          ×
        </button>
      </div>

      {/* 主显示区 */}
      <div
        className="flex flex-1 flex-col items-center justify-center px-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 当地语言原文（大字） */}
        <div
          className={
            'font-bold text-ink-primary ' + fontSize
          }
        >
          {text}
        </div>

        {/* 中文意思（小一号） */}
        <div className="mt-5 max-w-[90%] text-base text-ink-secondary">
          {translation}
        </div>

        {/* 大号播放按钮 */}
        <button
          onClick={(e) => {
            e.stopPropagation()
            handlePlay()
          }}
          className={
            'mt-10 flex h-24 w-24 items-center justify-center rounded-full text-4xl shadow-lg transition-colors ' +
            (playing ? 'bg-action text-white animate-pulse' : 'bg-grad-action text-white active:opacity-90')
          }
          aria-label={playing ? '停止播放' : '播放给摊主听'}
        >
          {playing ? '⏸' : '🔊'}
        </button>
        <div className="mt-3 text-xs text-ink-tertiary">
          {playing ? '播放中…' : '点这里念出声'}
        </div>
      </div>

      {/* 底部提示 */}
      <div
        className="border-t border-line bg-white/60 px-4 py-3 text-center text-xs text-ink-tertiary"
        onClick={(e) => e.stopPropagation()}
      >
        点屏幕空白处返回对话
      </div>
    </div>
  )
}
