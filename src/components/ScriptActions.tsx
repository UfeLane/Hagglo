import { useEffect, useState } from 'react'
import {
  ensureVoicesLoaded,
  hasVoiceFor,
  isTtsSupported,
  speak,
  stopSpeaking
} from '../lib/speech'
import { showToast } from '../lib/toast'
import ShowToMerchant from './ShowToMerchant'

interface ScriptActionsProps {
  /** 当地语言原文 */
  text: string
  /** 中文意思 */
  translation: string
  /** BCP-47 语言码 */
  lang: string
  /** 语言中文名，例如「泰语」 */
  langName: string
  /** 用户选的音色 key（如 female-soft / male-deep / merchant） */
  timbre?: string
  size?: 'sm' | 'md'
}

/**
 * 话术卡片底部那对 🔊 / 复制 按钮，三页共用。
 * - 🔊 按下立刻进入"播放中"动画状态；再按一下停止
 * - 设备没装当地语言 voice 时，弹 Toast 提示并自动用中文译文兜底朗读
 * - 复制后弹 Toast，显示具体复制了什么
 */
export default function ScriptActions({
  text,
  translation,
  lang,
  langName,
  timbre = 'female-young',
  size = 'md'
}: ScriptActionsProps) {
  const [playing, setPlaying] = useState(false)
  const [showing, setShowing] = useState(false)

  // 浏览器首次加载 voices 是异步的，先触发一下
  useEffect(() => {
    ensureVoicesLoaded()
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
      // 仅 native(浏览器原生 TTS) 模式可能没该语言语音；走 OpenAI 时永远 true
      showToast(`当前设备没装${langName}语音`, {
        type: 'warn',
        detail: '可在 .env 把 VITE_TTS_PROVIDER 改成 openai 走云端真人音；或去系统设置安装该语言语音包。',
        durationMs: 3200
      })
      setPlaying(true)
      const h = speak(translation, 'zh-CN', { timbre })
      await h.done
      setPlaying(false)
      return
    }

    setPlaying(true)
    const h = speak(text, lang, { timbre })
    showToast(`正在用${langName}播放`, { type: 'success', durationMs: 1400 })
    await h.done
    setPlaying(false)
  }

  const baseCls =
    'border-[2.5px] border-toy-black font-mono font-bold uppercase tracking-wider transition-all active:translate-x-[1px] active:translate-y-[1px] ' +
    (size === 'sm' ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]')

  return (
    <>
      <div className="flex flex-wrap justify-end gap-1.5">
        <button
          onClick={handlePlay}
          className={
            baseCls + ' ' +
            (playing
              ? 'bg-combat text-toy-white animate-pulse'
              : 'bg-gold-tint text-toy-black')
          }
          style={{ borderRadius: 3 }}
        >
          {playing ? '⏸ 停止' : '🔊 播放'}
        </button>
        <button
          onClick={() => setShowing(true)}
          className={baseCls + ' bg-combat-tint text-toy-black'}
          style={{ borderRadius: 3 }}
        >
          👀 给摊主看
        </button>
      </div>
      {showing && (
        <ShowToMerchant
          text={text}
          translation={translation}
          lang={lang}
          langName={langName}
          timbre={timbre}
          onClose={() => setShowing(false)}
        />
      )}
    </>
  )
}
