import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCountry, loadContext } from '../lib/context'
import ScriptActions from '../components/ScriptActions'

interface ScriptCard {
  id: string
  th: string
  cn: string
}

const SCRIPTS: ScriptCard[] = [
  { id: 's1', th: 'สวัสดีครับ เสื้อตัวนี้ราคาเท่าไหร่ครับ', cn: '你好，这件衣服多少钱？' },
  { id: 's2', th: '200 บาท ได้ไหมครับ ซื้อสองตัวเลย', cn: '200铢可以吗？我买两件' }
]

export default function Result() {
  const navigate = useNavigate()
  const ctx = useMemo(() => loadContext(), [])
  const country = getCountry(ctx)

  // 简单按 askPrice 推一个"成交价"（mock）
  const ask = parseFloat(ctx.askPrice) || 350
  const target = parseFloat(ctx.targetPrice) || Math.round(ask * 0.6)
  const final = target
  const saved = ask - final
  const pct = ask > 0 ? Math.round((saved / ask) * 100) : 0

  return (
    <div className="flex min-h-screen flex-col bg-surface-base pb-8">
      <header className="flex items-center justify-between bg-grad-brand px-4 pt-5 pb-4 text-white">
        <button
          onClick={() => navigate('/bargain')}
          aria-label="返回"
          className="text-xl leading-none"
        >
          ←
        </button>
        <h1 className="text-base font-semibold">砍价结果</h1>
        <span className="w-6" />
      </header>

      <section className="mt-6 flex flex-col items-center animate-rise-in">
        <div className="text-5xl">🎉</div>
        <div className="mt-2 text-2xl font-bold text-ink-primary">砍价成功！</div>
        <div className="mt-1 text-sm text-ink-secondary">
          省下了 {country.currency}{saved}，厉害了！
        </div>
      </section>

      <section
        className="mx-4 mt-4 bg-white px-4 py-4 shadow-md"
        style={{ borderRadius: 14 }}
      >
        <div className="flex items-end justify-between">
          <div>
            <div className="text-sm text-ink-tertiary line-through">
              {country.currency}{ask}
            </div>
            <div className="text-3xl font-bold text-gold-deep">
              {country.currency}{final}
            </div>
          </div>
          <span
            className="bg-gold-tint px-2 py-1 text-xs font-medium text-gold-deep"
            style={{ borderRadius: 6 }}
          >
            省了 {pct}%
          </span>
        </div>

        <div className="my-3 h-px bg-line" />

        <div className="space-y-1.5 text-sm">
          <Row label="商品" value={ctx.item || '—'} />
          <Row
            label="场景"
            value={
              ctx.market
                ? ctx.marketNote
                  ? `${ctx.market} · ${ctx.marketNote}`
                  : ctx.market
                : country.name
            }
          />
        </div>
      </section>

      <section
        className="mx-4 mt-4 bg-white px-4 py-4 shadow-sm"
        style={{ borderRadius: 14 }}
      >
        <div className="mb-3 font-medium text-ink-primary">📋 本次话术</div>
        <div>
          {SCRIPTS.map((s, idx) => (
            <div key={s.id}>
              {idx > 0 && <div className="my-3 h-px bg-line" />}
              <ScriptRow script={s} lang={country.langCode} langName={country.langName} />
            </div>
          ))}
        </div>
      </section>

      <div className="mx-4 mt-6 flex flex-col gap-3">
        <button
          onClick={() => navigate('/setup')}
          className="w-full rounded-full bg-grad-action py-4 text-base font-semibold text-white shadow-md active:opacity-90"
        >
          再砍一件 →
        </button>
        <button className="w-full rounded-full bg-brand-tint py-4 text-base font-semibold text-brand active:opacity-80">
          分享战绩
        </button>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex">
      <span className="w-12 text-ink-tertiary">{label}</span>
      <span className="text-ink-primary">{value}</span>
    </div>
  )
}

function ScriptRow({ script, lang, langName }: { script: ScriptCard; lang: string; langName: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1">
        <div className="text-sm text-ink-primary">{script.th}</div>
        <div className="mt-0.5 text-xs text-ink-secondary">{script.cn}</div>
      </div>
      <div className="shrink-0">
        <ScriptActions
          text={script.th}
          translation={script.cn}
          lang={lang}
          langName={langName}
          size="sm"
        />
      </div>
    </div>
  )
}
