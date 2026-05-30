import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCountry, loadContext, saveContext } from '../lib/context'
import { speak, stopSpeaking } from '../lib/speech'
import ScriptActions from '../components/ScriptActions'
import {
  generateScripts,
  InboundResult,
  ScriptItem,
  simulateMerchantSpeech,
  TONE_META,
  ToneTag
} from '../lib/translate'

type Bubble =
  | { id: string; kind: 'ai'; text: string }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'inbound'; original: string; translation: string; tone?: ToneTag; toneNote?: string }
  | { id: string; kind: 'scripts'; intro?: string; items: ScriptItem[] }

type SimPhase = 'listening' | 'recognizing' | 'done'

let __idSeq = 0
const nextId = () => `b${++__idSeq}`

export default function Bargain() {
  const navigate = useNavigate()
  const ctx = useMemo(() => loadContext(), [])
  const country = getCountry(ctx)
  const fullScene = ctx.marketNote ? `${ctx.market} · ${ctx.marketNote}` : ctx.market

  // 进页面就立刻显示这 3 条欢迎气泡（不等 LLM），AI 开场白话术后追加
  const [bubbles, setBubbles] = useState<Bubble[]>(() => [
    {
      id: nextId(),
      kind: 'ai',
      text: `${country.flag} 欢迎来到 ${country.name}！这件「${ctx.item || '商品'}」${fullScene ? '在' + fullScene : ''} 合理成交价 ${country.currency}${suggestRange(ctx.askPrice)}${ctx.targetPrice ? `，你的目标 ${country.currency}${ctx.targetPrice} 很合理` : '，目标价可以更激进一点'} 💪`,
    },
    {
      id: nextId(),
      kind: 'ai',
      text: `📌 砍价小贴士：${country.cultureTip}`,
    },
    {
      id: nextId(),
      kind: 'ai',
      text: '⏳ 正在帮你准备开场白…',
    },
  ])
  const [composing, setComposing] = useState(false)
  const [composeText, setComposeText] = useState('')

  const persistScripts = (items: ScriptItem[]) => {
    if (!items || items.length === 0) return
    saveContext({ ...ctx, lastScripts: items.map((s) => ({ id: s.id, th: s.th, cn: s.cn })) })
  }

  // 模拟听筒识别
  const [simulating, setSimulating] = useState(false)
  const [simPhase, setSimPhase] = useState<SimPhase>('listening')
  const [simResult, setSimResult] = useState<InboundResult | null>(null)
  const [pending, setPending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 首次进入：根据语言生成开场话术
  useEffect(() => {
    let mounted = true
    ;(async () => {
      const opening = await generateScripts({
        countryLang: country.langCode,
        countryLangName: country.langName,
        item: ctx.item,
        askPrice: ctx.askPrice,
        targetPrice: ctx.targetPrice,
        scene: fullScene
      })
      if (!mounted) return
      persistScripts(opening)
      setBubbles([
        {
          id: nextId(),
          kind: 'ai',
          text: `这件 ${ctx.item || '商品'}${fullScene ? ' · ' + fullScene : ''} 合理成交价 ${country.currency}${suggestRange(ctx.askPrice)}，你的目标价${ctx.targetPrice ? ' 很合理' : ' 可以更激进一点'} 💪`
        },
        {
          id: nextId(),
          kind: 'ai',
          text: `${country.flag} 砍价小贴士：${country.cultureTip}`
        },
        { id: nextId(), kind: 'ai', text: '试试这句开场白 👇' },
        { id: nextId(), kind: 'scripts', items: [opening[0]] }
      ])
    })()
    return () => {
      mounted = false
      stopSpeaking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth'
    })
  }, [bubbles])

  const startListenSimulation = async () => {
    setSimulating(true)
    setSimResult(null)
    setSimPhase('listening')
    await delay(1200)
    setSimPhase('recognizing')
    const r = await simulateMerchantSpeech({
      langCode: country.langCode,
      langName: country.langName,
      item: ctx.item,
      askPrice: ctx.askPrice,
      targetPrice: ctx.targetPrice,
      scene: fullScene,
    })
    setSimResult(r)
    setSimPhase('done')
  }

  const acceptInboundResult = async (r: InboundResult) => {
    setSimulating(false)
    setSimResult(null)
    setPending(true)

    setBubbles((prev) => [
      ...prev,
      {
        id: nextId(),
        kind: 'inbound',
        original: r.original,
        translation: r.translation,
        tone: r.tone,
        toneNote: r.toneNote
      }
    ])

    try {
      const next = await generateScripts({
        countryLang: country.langCode,
        countryLangName: country.langName,
        item: ctx.item,
        askPrice: ctx.askPrice,
        targetPrice: ctx.targetPrice,
        scene: fullScene,
        lastInbound: r.original
      })
      setBubbles((prev) => [
        ...prev,
        { id: nextId(), kind: 'ai', text: `${TONE_META[r.tone].emoji} ${r.toneNote}` },
        { id: nextId(), kind: 'scripts', items: next }
      ])
      persistScripts(next)
    } finally {
      setPending(false)
    }
  }

  const submitCompose = async () => {
    const text = composeText.trim()
    if (!text) return
    setComposing(false)
    setComposeText('')
    setBubbles((prev) => [...prev, { id: nextId(), kind: 'user', text }])
    const items = await generateScripts({
      countryLang: country.langCode,
      countryLangName: country.langName,
      item: ctx.item,
      askPrice: ctx.askPrice,
      targetPrice: ctx.targetPrice,
      scene: fullScene,
      lastInbound: text
    })
    setBubbles((prev) => [
      ...prev,
      { id: nextId(), kind: 'ai', text: '帮你翻成当地话，照着念就行 👇' },
      { id: nextId(), kind: 'scripts', items: [items[0]] }
    ])
    persistScripts(items)
  }

  return (
    <div className="app-shell flex min-h-screen flex-col bg-bg-base">
      {/* 玩具主义双色斜切顶栏 */}
      <header className="pt-safe header-diagonal flex items-center justify-between border-b-[3px] border-toy-black px-4 pb-3">
        <button
          onClick={() => navigate('/setup')}
          aria-label="返回"
          className="flex h-8 w-8 items-center justify-center border-[2px] border-toy-white bg-toy-black font-mono text-base font-bold text-toy-white active:translate-x-[1px] active:translate-y-[1px]"
          style={{ borderRadius: 3 }}
        >
          ←
        </button>
        <h1 className="font-display text-base uppercase tracking-tight text-toy-white" style={{ textShadow: '2px 2px 0 #121212' }}>
          HAGGLO · 砍价中
        </h1>
        <span className="border-[2px] border-toy-white bg-gold px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-toy-black" style={{ borderRadius: 2 }}>
          {country.flag} {country.code}
        </span>
      </header>

      {/* 商品概要卡 */}
      <div className="mx-4 mt-3">
        <div className="brutal-sm flex items-center justify-between bg-bg-highlight px-4 py-3" style={{ borderRadius: 4 }}>
          <div className="min-w-0">
            <div className="font-display text-base uppercase tracking-tight text-toy-black truncate">{ctx.item || '商品'}</div>
            <div className="mt-0.5 font-mono text-xs text-text-secondary line-through">
              标价 {country.currency}{ctx.askPrice || '—'}
            </div>
            {ctx.marketNote && (
              <div className="mt-0.5 text-[10px] text-text-secondary">📝 {ctx.marketNote}</div>
            )}
          </div>
          {ctx.targetPrice && (
            <div className="ml-3 shrink-0 border-[2.5px] border-toy-black bg-gold px-2.5 py-1 text-right" style={{ borderRadius: 3 }}>
              <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-toy-black">目标</div>
              <div className="font-mono text-lg font-bold leading-none text-toy-black">
                {country.currency}{ctx.targetPrice}
              </div>
            </div>
          )}
        </div>
      </div>

      <main
        ref={scrollRef}
        className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-44 pt-4"
      >
        {bubbles.map((b) =>
          b.kind === 'ai' ? (
            <AiBubble key={b.id}>{b.text}</AiBubble>
          ) : b.kind === 'user' ? (
            <UserBubble key={b.id}>{b.text}</UserBubble>
          ) : b.kind === 'inbound' ? (
            <InboundCard
              key={b.id}
              original={b.original}
              translation={b.translation}
              tone={b.tone}
              toneNote={b.toneNote}
              lang={country.langCode}
              langName={country.langName}
            />
          ) : (
            <div key={b.id} className="flex flex-col gap-3">
              {b.items.map((s) => (
                <ScriptBubble key={s.id} script={s} lang={country.langCode} langName={country.langName} timbre={ctx.voiceTimbre} />
              ))}
            </div>
          )
        )}
        {pending && (
          <div className="self-start border-[2px] border-toy-black bg-bg-highlight px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-toy-black" style={{ borderRadius: 2 }}>
            ⏳ 生成中…
          </div>
        )}
      </main>

      {/* 听筒识别弹窗 */}
      {simulating && (
        <Sheet onClose={() => setSimulating(false)}>
          <ListenPanel
            phase={simPhase}
            result={simResult}
            langCode={country.langCode}
            langName={country.langName}
            onCancel={() => setSimulating(false)}
            onRetry={() => startListenSimulation()}
            onAccept={(r) => acceptInboundResult(r)}
          />
        </Sheet>
      )}

      {/* 自定义回复弹窗 */}
      {composing && (
        <Sheet onClose={() => setComposing(false)}>
          <div className="mb-2 font-display text-sm uppercase tracking-wider text-toy-black">你想说什么（中文）</div>
          <textarea
            value={composeText}
            onChange={(e) => setComposeText(e.target.value)}
            placeholder={`例如：${country.exampleHaggleLine}`}
            rows={3}
            className="w-full resize-none border-[3px] border-toy-black bg-toy-white px-3 py-2 text-sm text-toy-black placeholder:text-text-secondary outline-none focus:bg-bg-highlight"
            style={{ borderRadius: 4 }}
          />
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                setComposing(false)
                setComposeText('')
              }}
              className="brutal flex-1 bg-toy-white py-3 font-display text-sm uppercase tracking-wider text-toy-black"
              style={{ borderRadius: 4 }}
            >
              取消
            </button>
            <button
              onClick={submitCompose}
              className="brutal flex-[2] bg-combat py-3 font-display text-sm uppercase tracking-wider text-toy-white"
              style={{ borderRadius: 4 }}
            >
              翻成 {country.langName} →
            </button>
          </div>
        </Sheet>
      )}

      {/* 底部固定操作条 */}
      {!composing && !simulating && (
        <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[480px] items-center gap-2 border-t-[3px] border-toy-black bg-bg-base px-3 py-3 pb-safe">
          <button
            onClick={startListenSimulation}
            aria-label="听摊主说话"
            className="brutal flex h-12 w-12 shrink-0 items-center justify-center bg-combat text-xl text-toy-white"
            style={{ borderRadius: 4 }}
          >
            🎤
          </button>
          <button
            onClick={() => setComposing(true)}
            className="brutal flex flex-1 items-center justify-center gap-1 bg-toy-white py-3 font-display text-xs uppercase tracking-wider text-toy-black"
            style={{ borderRadius: 4 }}
          >
            ✏️ 自定义回复
          </button>
          <button
            onClick={() => navigate('/result')}
            className="brutal shrink-0 bg-brand px-3 py-3 font-display text-xs uppercase tracking-wider text-toy-white"
            style={{ borderRadius: 4 }}
          >
            结束 →
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- 子组件 ----------

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-20 bg-toy-black/40" onClick={onClose} />
      <div
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t-[3px] border-x-[3px] border-toy-black bg-bg-base p-4 pb-safe"
        style={{ borderRadius: '8px 8px 0 0' }}
      >
        {children}
      </div>
    </>
  )
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="toyist-cool relative max-w-[85%] self-start bg-toy-white px-4 py-3 text-sm leading-relaxed text-toy-black"
      style={{ borderRadius: 4 }}
    >
      <span className="absolute -left-2 -top-2 inline-flex h-6 w-6 items-center justify-center border-[2px] border-dashed border-brand bg-brand text-xs text-toy-white" style={{ borderRadius: 3 }}>
        AI
      </span>
      {children}
    </div>
  )
}

function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="toyist-accent relative max-w-[85%] self-end bg-gold-tint px-4 py-3 text-sm font-medium text-toy-black"
      style={{ borderRadius: 4 }}
    >
      <span className="absolute -right-2 -top-2 inline-flex h-6 w-6 items-center justify-center border-[2px] border-dashed border-gold-deep bg-gold font-mono text-xs font-bold text-toy-black" style={{ borderRadius: 3 }}>
        我
      </span>
      {children}
    </div>
  )
}

function InboundCard({
  original,
  translation,
  tone,
  toneNote,
  lang,
  langName,
}: {
  original: string
  translation: string
  tone?: ToneTag
  toneNote?: string
  lang: string
  langName: string
}) {
  const meta = tone ? TONE_META[tone] : null
  const isTough = tone === '强硬' || tone === '不耐烦'
  const [playing, setPlaying] = useState(false)
  const handlePlay = async () => {
    if (playing) {
      stopSpeaking()
      setPlaying(false)
      return
    }
    setPlaying(true)
    const h = speak(original, lang, { timbre: 'merchant' })
    await h.done
    setPlaying(false)
  }
  return (
    <div
      className={
        'brutal relative w-full self-start px-4 py-3 ' +
        (isTough ? 'bg-combat-tint' : 'bg-bg-highlight')
      }
      style={{ borderRadius: 4 }}
    >
      <span className="sticker absolute -left-3 -top-3 rotate-[-10deg] text-2xl">🎤</span>
      <div className="mb-1.5 ml-5 flex items-center justify-between gap-2">
        <span className="font-display text-xs uppercase tracking-wider text-toy-black">摊主刚才说</span>
        {tone && meta && (
          <span
            className="border-[2px] border-toy-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider"
            style={{
              borderRadius: 2,
              background: isTough ? '#A63117' : '#D9BE36',
              color: isTough ? '#FFFFFF' : '#121212',
            }}
          >
            {meta.emoji} {tone}
          </span>
        )}
      </div>
      <div className="border-[2.5px] border-toy-black bg-toy-white px-3 py-2.5" style={{ borderRadius: 3 }}>
        <div className="text-sm text-toy-black">{original}</div>
        <div className="mt-1 text-xs text-text-secondary">「{translation}」</div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          onClick={handlePlay}
          aria-label={`用${langName}朗读摊主原话`}
          className={
            'border-[2.5px] border-toy-black px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all active:translate-x-[1px] active:translate-y-[1px] ' +
            (playing
              ? 'bg-combat text-toy-white animate-pulse'
              : 'bg-toy-white text-toy-black')
          }
          style={{ borderRadius: 3 }}
        >
          {playing ? '⏸ 停止' : '🔊 听摊主'}
        </button>
        {toneNote && (
          <span className="ml-auto text-[11px] text-toy-black">💡 {toneNote}</span>
        )}
      </div>
    </div>
  )
}

function ScriptBubble({ script, lang, langName, timbre }: { script: ScriptItem; lang: string; langName: string; timbre: string }) {
  return (
    <div
      className="toyist-cool relative w-full self-start overflow-hidden bg-toy-white"
      style={{ borderRadius: 4 }}
    >
      <div className="h-[6px] w-full bg-brand" />
      <span className="sticker absolute -right-3 -top-3 rotate-[12deg] text-xl">💬</span>
      <div className="px-4 py-3">
        <div className="font-display text-base text-toy-black">{script.th}</div>
        <div className="mt-1 text-sm text-text-secondary">{script.cn}</div>
        <div className="mt-3 flex justify-end">
          <ScriptActions
            text={script.th}
            translation={script.cn}
            lang={lang}
            langName={langName}
            timbre={timbre}
          />
        </div>
      </div>
    </div>
  )
}

function delay(ms: number) {
  return new Promise<void>((res) => setTimeout(res, ms))
}

function suggestRange(ask: string): string {
  const n = parseFloat(ask.replace(/[^\d.]/g, ''))
  if (!isFinite(n) || n <= 0) return ''
  const low = Math.round(n * 0.5)
  const high = Math.round(n * 0.65)
  return `${low}-${high}`
}

// ===== 听筒识别面板 =====

function ListenPanel({
  phase,
  result,
  langCode,
  langName,
  onCancel,
  onRetry,
  onAccept
}: {
  phase: SimPhase
  result: InboundResult | null
  langCode: string
  langName: string
  onCancel: () => void
  onRetry: () => void
  onAccept: (r: InboundResult) => void
}) {
  // hooks 必须在 early-return 之前
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (phase === 'done' && result) {
      let alive = true
      ;(async () => {
        setPlaying(true)
        const h = speak(result.original, langCode, { timbre: 'merchant' })
        await h.done
        if (alive) setPlaying(false)
      })()
      return () => { alive = false; stopSpeaking() }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, result?.original])

  if (phase !== 'done' || !result) {
    return (
      <div className="flex flex-col items-center py-3">
        <div className="mb-3 flex items-center gap-2">
          <span className="font-display text-sm uppercase tracking-wider text-toy-black">
            {phase === 'listening' ? '🎤 正在听摊主说话' : '🧠 正在识别 + 翻译'}
          </span>
          <span className="border-[2px] border-toy-black bg-gold px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-toy-black" style={{ borderRadius: 2 }}>
            DEMO
          </span>
        </div>

        {/* 麦克风 + 光晕 */}
        <div className="relative my-3 flex h-20 w-20 items-center justify-center">
          <div
            className={
              'mic-halo absolute inset-0 ' +
              (phase === 'listening' ? 'text-combat' : 'text-gold-deep')
            }
            style={{ borderRadius: 4 }}
          />
          <div
            className={
              'relative z-10 flex h-16 w-16 items-center justify-center border-[3px] border-toy-black text-3xl text-toy-white ' +
              (phase === 'listening' ? 'bg-combat' : 'bg-gold')
            }
            style={{ borderRadius: 4, boxShadow: '4px 4px 0 0 #121212' }}
          >
            🎤
          </div>
        </div>

        <div className={'wave mt-3 ' + (phase === 'listening' ? 'text-combat' : 'text-gold-deep')}>
          <span /><span /><span /><span /><span />
        </div>

        <div className="mt-4 text-center text-xs text-toy-black">
          {phase === 'listening'
            ? `把手机听筒贴近摊主，识别 ${langName} 中…`
            : '已听完，正在翻译并判断语气…'}
        </div>

        <button
          onClick={onCancel}
          className="brutal-sm mt-5 bg-toy-white px-6 py-2 font-display text-sm uppercase tracking-wider text-toy-black"
          style={{ borderRadius: 4 }}
        >
          取消
        </button>
      </div>
    )
  }

  const meta = TONE_META[result.tone]
  const isTough = result.tone === '强硬' || result.tone === '不耐烦'
  const playMerchant = async () => {
    if (playing) {
      stopSpeaking()
      setPlaying(false)
      return
    }
    setPlaying(true)
    const h = speak(result.original, langCode, { timbre: 'merchant' })
    await h.done
    setPlaying(false)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="font-display text-sm uppercase tracking-wider text-toy-black">🎤 摊主刚才说</div>
        <span
          className="border-[2px] border-toy-black px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider"
          style={{
            borderRadius: 2,
            background: isTough ? '#A63117' : '#D9BE36',
            color: isTough ? '#FFFFFF' : '#121212'
          }}
        >
          {meta.emoji} {result.tone}
        </span>
      </div>

      {/* 原文 + 译文 + 重播 */}
      <div className="brutal bg-toy-white px-3 py-3" style={{ borderRadius: 4 }}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 font-display text-base text-toy-black">{result.original}</div>
          <button
            onClick={playMerchant}
            aria-label={`用${langName}重播摊主原话`}
            className={
              'shrink-0 border-[2.5px] border-toy-black px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all active:translate-x-[1px] active:translate-y-[1px] ' +
              (playing
                ? 'bg-combat text-toy-white animate-pulse'
                : 'bg-bg-highlight text-toy-black')
            }
            style={{ borderRadius: 3 }}
          >
            {playing ? '⏸ 停止' : '🔊 重播'}
          </button>
        </div>
        <div className="mt-1.5 text-xs text-text-secondary">「{result.translation}」</div>
      </div>

      {/* 语气策略 */}
      <div
        className="mt-3 border-[2.5px] border-toy-black px-3 py-2 text-xs text-toy-black"
        style={{
          borderRadius: 3,
          background: isTough ? '#F6EAE7' : '#FBF8ED'
        }}
      >
        💡 {result.toneNote}
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={onCancel}
          className="brutal-sm flex-1 bg-toy-white py-3 font-display text-sm uppercase tracking-wider text-toy-black"
          style={{ borderRadius: 8 }}
        >
          关掉
        </button>
        <button
          onClick={() => onAccept(result)}
          className="brutal flex-[2] bg-combat py-3 font-display text-sm uppercase tracking-wider text-toy-white"
          style={{ borderRadius: 8 }}
        >
          回他这句 →
        </button>
      </div>
    </div>
  )
}
