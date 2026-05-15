import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCountry, loadContext } from '../lib/context'
import { stopSpeaking } from '../lib/speech'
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
  /** 把市场 + 补充说明合成一段完整场景给 AI / 展示用 */
  const fullScene = ctx.marketNote
    ? `${ctx.market} · ${ctx.marketNote}`
    : ctx.market

  const [bubbles, setBubbles] = useState<Bubble[]>([])
  const [composing, setComposing] = useState(false)
  const [composeText, setComposeText] = useState('')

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
        item: ctx.item,
        askPrice: ctx.askPrice,
        targetPrice: ctx.targetPrice,
        scene: fullScene
      })
      if (!mounted) return
      setBubbles([
        {
          id: nextId(),
          kind: 'ai',
          text: `这件${ctx.item || '商品'}${fullScene ? ' ' + fullScene : ''}合理成交价 ${country.currency}${suggestRange(ctx.askPrice)}，你的目标价${ctx.targetPrice ? '很合理' : '可以更激进一点'} 💪`
        },
        {
          id: nextId(),
          kind: 'ai',
          text: `${country.flag} 当地砍价小贴士：${country.cultureTip}`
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

  /**
   * 模拟听筒识别全流程：
   *   1. 听 (1.2s)
   *   2. 识别 (调 simulateMerchantSpeech)
   *   3. 出原文 / 中文 / 语气 / 策略提示
   *   后续接真录音：把 simulateMerchantSpeech 换成 ASR+翻译+语气分类 即可
   */
  const startListenSimulation = async () => {
    setSimulating(true)
    setSimResult(null)
    setSimPhase('listening')
    // 阶段 1：假装在听
    await delay(1200)
    setSimPhase('recognizing')
    // 阶段 2：识别（这一步真实接入时换成 ASR + 翻译 + 语气分类）
    const r = await simulateMerchantSpeech({ langCode: country.langCode })
    setSimResult(r)
    setSimPhase('done')
  }

  /** 用户点"用这条" → 把识别结果写进对话流，并自动出新一轮回应话术 */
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
    } finally {
      setPending(false)
    }
  }

  /** 自定义中文回复 → 翻成当地语言 */
  const submitCompose = async () => {
    const text = composeText.trim()
    if (!text) return
    setComposing(false)
    setComposeText('')
    setBubbles((prev) => [...prev, { id: nextId(), kind: 'user', text }])
    const items = await generateScripts({
      countryLang: country.langCode,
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
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-base">
      <header className="flex items-center justify-between bg-grad-brand px-4 pt-5 pb-4 text-white">
        <button
          onClick={() => navigate('/setup')}
          aria-label="返回"
          className="text-xl leading-none"
        >
          ←
        </button>
        <h1 className="text-base font-semibold">砍价进行中</h1>
        <span
          className="bg-white/20 px-2 py-1 text-xs text-white"
          style={{ borderRadius: 6 }}
        >
          {country.flag} {ctx.market || country.name}
        </span>
      </header>

      <div
        className="mx-4 mt-3 flex items-center justify-between bg-gold-tint px-4 py-3"
        style={{ borderRadius: 10 }}
      >
        <div>
          <div className="font-bold text-ink-primary">{ctx.item || '商品'}</div>
          <div className="text-xs text-ink-secondary line-through">
            标价 {country.currency}{ctx.askPrice || '—'}
          </div>
          {ctx.marketNote && (
            <div className="mt-0.5 text-[11px] text-ink-tertiary">
              📝 {ctx.marketNote}
            </div>
          )}
        </div>
        {ctx.targetPrice && (
          <div className="text-right">
            <div className="text-xs text-ink-secondary">目标</div>
            <div className="text-xl font-bold text-gold-deep">
              {country.currency}{ctx.targetPrice}
            </div>
          </div>
        )}
      </div>

      <main
        ref={scrollRef}
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-44 pt-4"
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
            />
          ) : (
            <div key={b.id} className="flex flex-col gap-3">
              {b.items.map((s) => (
                <ScriptBubble key={s.id} script={s} lang={country.langCode} langName={country.langName} />
              ))}
            </div>
          )
        )}
        {pending && (
          <div className="self-start text-xs text-ink-tertiary">⏳ 正在翻译并生成回应…</div>
        )}
      </main>

      {/* 听筒识别弹窗（模拟流程：在听 → 在识别 → 出原文+翻译+语气）
          真实接入：把 simulateMerchantSpeech() 换成 ASR + 翻译 + 语气分类即可 */}
      {simulating && (
        <Sheet onClose={() => setSimulating(false)}>
          <ListenPanel
            phase={simPhase}
            result={simResult}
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
          <div className="mb-2 text-sm font-medium text-ink-primary">你想说什么（中文）</div>
          <textarea
            value={composeText}
            onChange={(e) => setComposeText(e.target.value)}
            placeholder={`例如：${country.exampleHaggleLine}`}
            rows={3}
            className="w-full resize-none rounded-md border border-line bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
          />
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                setComposing(false)
                setComposeText('')
              }}
              className="flex-1 rounded-full bg-line py-3 text-sm text-ink-secondary"
            >
              取消
            </button>
            <button
              onClick={submitCompose}
              className="flex-[2] rounded-full bg-grad-action py-3 text-sm font-semibold text-white"
            >
              翻成{country.langName} →
            </button>
          </div>
        </Sheet>
      )}

      {/* 底部固定操作条 */}
      {!composing && !simulating && (
        <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[480px] items-center gap-2 border-t border-line bg-white px-3 py-3 pb-safe">
          <button
            onClick={startListenSimulation}
            aria-label="听摊主说话"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xl text-brand shadow-sm active:opacity-80"
          >
            🎤
          </button>
          <button
            onClick={() => setComposing(true)}
            className="flex flex-1 items-center justify-center gap-1 rounded-full border border-line bg-white py-3 text-sm text-ink-primary"
          >
            ✏️ 自定义回复
          </button>
          <button
            onClick={() => navigate('/result')}
            className="shrink-0 rounded-full bg-grad-action px-4 py-3 text-sm font-semibold text-white shadow-md"
          >
            结束砍价 →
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
      <div className="fixed inset-0 z-20 bg-black/30" onClick={onClose} />
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] rounded-t-2xl border-t border-line bg-white p-4 shadow-lg">
        {children}
      </div>
    </>
  )
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="max-w-[80%] self-start border-l-4 border-brand bg-white px-4 py-3 text-sm leading-relaxed text-ink-primary shadow-sm"
      style={{ borderRadius: 14 }}
    >
      {children}
    </div>
  )
}

function UserBubble({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="max-w-[80%] self-end bg-grad-gold px-4 py-3 text-sm font-medium text-ink-primary shadow-sm"
      style={{ borderRadius: 14 }}
    >
      {children}
    </div>
  )
}

function InboundCard({
  original,
  translation,
  tone,
  toneNote
}: {
  original: string
  translation: string
  tone?: ToneTag
  toneNote?: string
}) {
  const meta = tone ? TONE_META[tone] : null
  return (
    <div
      className="self-start w-full border border-line bg-white px-4 py-3 shadow-sm"
      style={{ borderRadius: 14 }}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-xs text-brand">🌐 翻译</div>
        {tone && meta && (
          <span
            className="px-2 py-0.5 text-[11px] font-medium"
            style={{
              borderRadius: 6,
              background: meta.bg,
              color: meta.color
            }}
          >
            {meta.emoji} {tone}
          </span>
        )}
      </div>
      <div className="text-sm text-ink-primary">「{translation}」</div>
      <div className="mt-1 text-xs text-ink-tertiary">原文：{original}</div>
      {toneNote && (
        <div className="mt-2 border-t border-line pt-2 text-xs text-ink-secondary">
          💡 {toneNote}
        </div>
      )}
    </div>
  )
}

function ScriptBubble({ script, lang, langName }: { script: ScriptItem; lang: string; langName: string }) {
  return (
    <div
      className="self-start w-full overflow-hidden border border-line bg-white shadow-md"
      style={{ borderRadius: 14 }}
    >
      <div className="h-1 w-full bg-grad-gold" />
      <div className="px-4 py-3">
        <div className="font-medium text-ink-primary">{script.th}</div>
        <div className="mt-1 text-sm text-ink-secondary">{script.cn}</div>
        <div className="mt-3 flex justify-end">
          <ScriptActions
            text={script.th}
            translation={script.cn}
            lang={lang}
            langName={langName}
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
  langName,
  onCancel,
  onRetry,
  onAccept
}: {
  phase: SimPhase
  result: InboundResult | null
  langName: string
  onCancel: () => void
  onRetry: () => void
  onAccept: (r: InboundResult) => void
}) {
  if (phase !== 'done' || !result) {
    return (
      <div className="flex flex-col items-center py-2">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-sm font-medium text-ink-primary">
            {phase === 'listening' ? '🎤 正在听摊主说话' : '🧠 正在识别 + 翻译'}
          </span>
          <span
            className="bg-line px-2 py-0.5 text-[10px] text-ink-secondary"
            style={{ borderRadius: 4 }}
          >
            demo
          </span>
        </div>

        {/* 麦克风 + 光晕 */}
        <div className="relative my-2 flex h-20 w-20 items-center justify-center">
          <div
            className={
              'mic-halo absolute inset-0 rounded-full ' +
              (phase === 'listening' ? 'text-action' : 'text-gold-deep')
            }
          />
          <div
            className={
              'relative z-10 flex h-16 w-16 items-center justify-center rounded-full text-3xl text-white shadow-md ' +
              (phase === 'listening' ? 'bg-action' : 'bg-gold-deep')
            }
          >
            🎤
          </div>
        </div>

        {/* 声波柱 */}
        <div className={'wave mt-3 ' + (phase === 'listening' ? 'text-action' : 'text-gold-deep')}>
          <span /><span /><span /><span /><span />
        </div>

        <div className="mt-3 text-xs text-ink-tertiary">
          {phase === 'listening'
            ? `把手机听筒贴近摊主，识别 ${langName} 中…`
            : '已听完，正在翻译并判断语气…'}
        </div>

        <button
          onClick={onCancel}
          className="mt-5 rounded-full bg-line px-6 py-2 text-sm text-ink-secondary"
        >
          取消
        </button>
      </div>
    )
  }

  const meta = TONE_META[result.tone]
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm font-medium text-ink-primary">🎤 摊主刚才说</div>
        <span
          className="px-2 py-0.5 text-xs font-medium"
          style={{ borderRadius: 6, background: meta.bg, color: meta.color }}
        >
          {meta.emoji} {result.tone}
        </span>
      </div>

      {/* 原文 + 译文 */}
      <div
        className="mt-1 border border-line px-3 py-3"
        style={{ borderRadius: 10 }}
      >
        <div className="text-sm text-ink-primary">{result.original}</div>
        <div className="mt-1 text-xs text-ink-secondary">「{result.translation}」</div>
      </div>

      {/* 语气策略 */}
      <div
        className="mt-2 px-3 py-2 text-xs"
        style={{ borderRadius: 10, background: meta.bg, color: meta.color }}
      >
        💡 {result.toneNote}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-full bg-line py-3 text-sm text-ink-secondary"
        >
          关掉
        </button>
        <button
          onClick={onRetry}
          className="flex-1 rounded-full border border-line bg-white py-3 text-sm text-ink-primary"
        >
          重听
        </button>
        <button
          onClick={() => onAccept(result)}
          className="flex-[1.5] rounded-full bg-grad-action py-3 text-sm font-semibold text-white"
        >
          用这条 →
        </button>
      </div>
    </div>
  )
}
