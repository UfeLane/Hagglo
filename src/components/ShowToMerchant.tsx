import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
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
  /** 用户选的音色 key，跟 ScriptActions 一致 */
  timbre?: string
  onClose: () => void
}

/**
 * 全屏"给摊主看"模式：超大字 + 🔊 按钮 + 三个关闭点（×、↩ 返回、点空白）。
 * 故意做到很冗余 —— 任何一个能关就行。
 */
export default function ShowToMerchant({
  text,
  translation,
  lang,
  langName,
  timbre = 'female-young',
  onClose
}: ShowToMerchantProps) {
  const [playing, setPlaying] = useState(false)

  // 包一层日志，方便定位"按了没用"。所有关闭路径都走这里
  const close = () => {
    console.log('[ShowToMerchant] close')
    showToast('收到关闭点击 ✓', { type: 'success', durationMs: 800 })
    stopSpeaking()
    onClose()
  }

  useEffect(() => {
    ensureVoicesLoaded()
    // ESC 也能关
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    // 监听 TTS 失败事件，把后端报错原样弹给用户
    const onErr = (e: Event) => {
      const detail = (e as CustomEvent).detail
      setPlaying(false)
      showToast('🔇 播放失败', {
        type: 'error',
        detail: detail?.message || '未知错误',
        durationMs: 3500,
      })
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('hagglo:tts-error', onErr as EventListener)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hagglo:tts-error', onErr as EventListener)
      stopSpeaking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (playing) {
      stopSpeaking()
      setPlaying(false)
      return
    }
    if (!isTtsSupported()) {
      showToast('当前浏览器不支持语音播放', { type: 'warn' })
      return
    }
    setPlaying(true)
    showToast('正在合成…', { type: 'success', durationMs: 1200 })
    if (!hasVoiceFor(lang)) {
      showToast(`没装${langName}语音 · 用中文兜底`, { type: 'warn' })
      const h = speak(translation, 'zh-CN', { timbre })
      await h.done
      setPlaying(false)
      return
    }
    const h = speak(text, lang, { timbre })
    await h.done
    setPlaying(false)
  }

  // 字数越多字号越小，适配横屏夜市
  const fontSize =
    text.length <= 20 ? 'text-[40px] leading-[1.25]'
    : text.length <= 40 ? 'text-[32px] leading-[1.3]'
    : 'text-[26px] leading-[1.35]'

  return createPortal(
    <>
      {/* 全屏半透黑遮罩 —— 占满整个视口，点哪都关 */}
      <div
        className="fixed inset-0 z-[9998] bg-black/30"
        onClick={close}
        aria-hidden="true"
      />
      {/* 内容层 —— 居中显示 */}
      <div
        className="fixed inset-0 z-[9999] mx-auto flex max-w-[480px] flex-col bg-bg-base"
        role="dialog"
        aria-modal="true"
        onClick={close}
      >
        {/* 顶部黑色 brutal 横幅：大号 × 按钮 */}
        <div className="flex items-center justify-between border-b-[3px] border-toy-black bg-toy-black px-3 py-2">
          <span
            className="border-[2px] border-toy-white bg-combat px-2.5 py-1 font-display text-xs uppercase tracking-wider text-toy-white"
            style={{ borderRadius: 2 }}
          >
            👋 请摊主看这里
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              close()
            }}
            className="flex h-12 w-12 items-center justify-center border-[3px] border-toy-white bg-combat font-display text-2xl font-bold leading-none text-toy-white active:translate-x-[1px] active:translate-y-[1px]"
            style={{ borderRadius: 4 }}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        {/* 主显示区 */}
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          {/* 当地语言原文（大字） */}
          <div className={'font-display text-toy-black ' + fontSize}>
            {text}
          </div>

          {/* 中文意思（小一号） */}
          <div className="mt-6 max-w-[90%] border-[2.5px] border-toy-black bg-bg-highlight px-4 py-2 text-base text-toy-black" style={{ borderRadius: 3 }}>
            {translation}
          </div>

          {/* 大号 🔊 按钮（唯一阻止冒泡的元素） */}
          <button
            type="button"
            onClick={handlePlay}
            className="mt-10 flex flex-col items-center gap-3 outline-none"
            aria-label={playing ? '停止播放' : '播放给摊主听'}
          >
            <span
              className={
                'brutal flex h-28 w-28 items-center justify-center text-5xl ' +
                (playing ? 'bg-combat text-toy-white animate-pulse' : 'bg-combat text-toy-white')
              }
              style={{ borderRadius: 4 }}
            >
              {playing ? '⏸' : '🔊'}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
              {playing ? 'PLAYING…' : 'TAP TO SPEAK'}
            </span>
          </button>
        </div>

        {/* 底部超大返回条：占满宽度，铁定能点到 */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            close()
          }}
          className="border-t-[3px] border-toy-black bg-toy-black px-4 py-4 font-display text-base uppercase tracking-tight text-toy-white active:bg-toy-black/80"
        >
          ↩ 返回对话
        </button>
      </div>
    </>,
    document.body
  )
}
