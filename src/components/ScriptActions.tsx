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
  size = 'md'
}: ScriptActionsProps) {
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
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
      showToast(`当前设备没装${langName}语音`, {
        type: 'warn',
        detail: '已用中文译文兜底朗读。可去系统设置 → 语言/朗读 下载语音包获得真实口音。',
        durationMs: 3200
      })
      setPlaying(true)
      const h = speak(translation, 'zh-CN')
      await h.done
      setPlaying(false)
      return
    }

    setPlaying(true)
    showToast(`正在用${langName}播放`, { type: 'success', durationMs: 1400 })
    const h = speak(text, lang)
    await h.done
    setPlaying(false)
  }

  const handleCopy = async () => {
    const payload = `${text}\n${translation}`
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
      showToast('已复制到剪贴板', {
        type: 'success',
        detail: '可粘到翻译 App / 微信 / 备忘录里给摊主看。\n' + payload
      })
    } catch {
      showToast('复制失败，请手动选中文本', { type: 'error' })
    }
  }

  const cls =
    (size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs') +
    ' transition-colors'

  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          onClick={handlePlay}
          className={
            cls +
            ' ' +
            (playing
              ? 'bg-action text-white animate-pulse'
              : 'bg-gold-tint text-gold-deep active:opacity-80')
          }
          style={{ borderRadius: 6 }}
        >
          {playing ? '⏸ 停止' : '🔊 播放'}
        </button>
        <button
          onClick={() => setShowing(true)}
          className={cls + ' bg-action-tint text-action active:opacity-80'}
          style={{ borderRadius: 6 }}
        >
          👀 给摊主看
        </button>
        <button
          onClick={handleCopy}
          className={cls + ' bg-brand-tint text-brand active:opacity-80'}
          style={{ borderRadius: 6 }}
        >
          {copied ? '已复制 ✓' : '复制'}
        </button>
      </div>
      {showing && (
        <ShowToMerchant
          text={text}
          translation={translation}
          lang={lang}
          langName={langName}
          onClose={() => setShowing(false)}
        />
      )}
    </>
  )
}
