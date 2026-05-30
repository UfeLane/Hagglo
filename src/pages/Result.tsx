import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCountry, loadContext } from '../lib/context'
import ScriptActions from '../components/ScriptActions'

interface ScriptCard {
  id: string
  th: string
  cn: string
}

/** 各语种的 Result 页占位话术（仅在 Bargain 页一次都没生成过时兜底） */
const FALLBACK_SCRIPTS: Record<string, ScriptCard[]> = {
  th: [
    { id: 's1', th: 'สวัสดีครับ เสื้อตัวนี้ราคาเท่าไหร่ครับ', cn: '你好，这件衣服多少钱？' },
    { id: 's2', th: '200 บาท ได้ไหมครับ ซื้อสองตัวเลย', cn: '200铢可以吗？我买两件' },
  ],
  ja: [
    { id: 's1', th: 'すみません、これはおいくらですか？', cn: '请问这个多少钱？' },
    { id: 's2', th: 'もう少し安くなりませんか？現金で払います', cn: '能再便宜点吗？我付现金' },
  ],
  ko: [
    { id: 's1', th: '저기요, 이거 얼마예요?', cn: '请问这个多少钱？' },
    { id: 's2', th: '조금만 깎아 주세요. 현금으로 낼게요', cn: '稍微便宜点吧，我付现金' },
  ],
  vi: [
    { id: 's1', th: 'Xin chào, cái này bao nhiêu tiền vậy?', cn: '你好，这个多少钱？' },
    { id: 's2', th: 'Anh giảm thêm chút nữa đi, em mua hai cái', cn: '再便宜点吧，我买两件' },
  ],
  tr: [
    { id: 's1', th: 'Merhaba, bunun fiyatı ne kadar?', cn: '你好，这个多少钱？' },
    { id: 's2', th: 'Biraz daha indirim yapın, iki tane alıyorum', cn: '再便宜点吧，我买两件' },
  ],
  yue: [
    { id: 's1', th: '老板，呢个几钱呀？', cn: '老板，这个多少钱？' },
    { id: 's2', th: '平啲啦，俾150我得唔得呀？', cn: '便宜点吧，给150行不行？' },
  ],
  default: [
    { id: 's1', th: 'Hello, how much is this?', cn: '你好，这个多少钱？' },
    { id: 's2', th: 'Can you give me a better price? I will pay cash', cn: '能给个好价吗？我付现金' },
  ],
}

function pickFallback(lang: string): ScriptCard[] {
  const k = lang.split('-')[0].toLowerCase()
  return FALLBACK_SCRIPTS[k] || FALLBACK_SCRIPTS.default
}

export default function Result() {
  const navigate = useNavigate()
  const ctx = useMemo(() => loadContext(), [])
  const country = getCountry(ctx)

  // 优先用 Bargain 页这次砍价时实际生成的话术；没有再退到该语种的占位话术
  const scripts: ScriptCard[] =
    ctx.lastScripts && ctx.lastScripts.length > 0
      ? ctx.lastScripts.slice(0, 3)
      : pickFallback(country.langCode)

  // 简单按 askPrice 推一个"成交价"（mock）
  const ask = parseFloat(ctx.askPrice) || 350
  const target = parseFloat(ctx.targetPrice) || Math.round(ask * 0.6)
  const final = target
  const saved = ask - final
  const pct = ask > 0 ? Math.round((saved / ask) * 100) : 0

  return (
    <div className="app-shell flex min-h-screen flex-col bg-bg-base pb-10">
      <header className="pt-safe header-diagonal flex items-center justify-between border-b-[3px] border-toy-black px-4 pb-3">
        <button
          onClick={() => navigate('/bargain')}
          aria-label="返回"
          className="flex h-8 w-8 items-center justify-center border-[2px] border-toy-white bg-toy-black font-mono text-base font-bold text-toy-white active:translate-x-[1px] active:translate-y-[1px]"
          style={{ borderRadius: 3 }}
        >
          ←
        </button>
        <h1 className="font-display text-base uppercase tracking-tight text-toy-white">
          HAGGLO · 战报
        </h1>
        <span className="w-8" />
      </header>

      {/* 庆祝大字报：明金虚线 + 心跳卷曲心 */}
      <section className="mx-4 mt-6 animate-rise-in">
        <div className="toyist-accent relative bg-toy-white px-5 py-7 text-center" style={{ borderRadius: 4 }}>
          {/* 卷曲尾巴里的脉动心（玩具主义图的核心符号） */}
          <span className="heart-pulse sticker absolute -top-5 left-1/2 -translate-x-1/2 text-4xl">💛</span>
          <span className="sticker absolute -left-3 top-6 rotate-[-12deg] text-2xl">🎉</span>
          <span className="sticker absolute -right-2 top-8 rotate-[14deg] text-2xl">💸</span>
          <span className="sticker absolute -bottom-3 right-6 rotate-[-8deg] text-2xl">🏆</span>

          <div className="font-display text-3xl uppercase tracking-tight text-toy-black">
            砍价成功！
          </div>
          <div className="mt-2 font-mono text-xs uppercase tracking-widest text-text-secondary">
            BARGAIN · WIN
          </div>
          <div className="mt-3 text-sm text-toy-black">
            你省下了 <span className="font-mono font-bold text-combat">{country.currency}{saved}</span>，
            厉害了 👏
          </div>
        </div>
      </section>

      {/* 价格对比卡：金虚线 */}
      <section className="mx-4 mt-5">
        <div className="toyist-accent bg-toy-white px-4 py-4" style={{ borderRadius: 4 }}>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-xs text-text-secondary line-through">
                {country.currency}{ask}
              </div>
              <div className="font-mono text-5xl font-bold leading-none text-toy-black">
                {country.currency}{final}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                FINAL PRICE
              </div>
            </div>
            <span
              className="border-[3px] border-toy-black bg-gold px-3 py-2 text-center"
              style={{ borderRadius: 3, boxShadow: '3px 3px 0 0 #121212', transform: 'rotate(4deg)' }}
            >
              <div className="font-mono text-[9px] font-bold uppercase tracking-widest text-toy-black">省了</div>
              <div className="font-display text-2xl leading-none text-toy-black">{pct}%</div>
            </span>
          </div>

          <div className="dot-divider" />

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
        </div>
      </section>

      {/* 本次话术 */}
      <section className="mx-4 mt-5">
        <div className="toyist-cool bg-toy-white px-4 py-4" style={{ borderRadius: 4 }}>
          <div className="mb-3 flex items-center gap-2 font-display text-sm uppercase tracking-wider text-toy-black">
            <span>📋 本次话术</span>
            <span className="border-[2px] border-toy-black bg-bg-highlight px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-toy-black" style={{ borderRadius: 2 }}>
              x{scripts.length}
            </span>
          </div>
          <div>
            {scripts.map((s, idx) => (
              <div key={s.id}>
                {idx > 0 && <div className="dot-divider" style={{ margin: '12px 0' }} />}
                <ScriptRow script={s} lang={country.langCode} langName={country.langName} timbre={ctx.voiceTimbre} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-4 mt-6 flex flex-col gap-3">
        <button
          onClick={() => navigate('/setup')}
          className="brutal w-full bg-combat py-4 font-display text-lg uppercase tracking-tight text-toy-white"
          style={{ borderRadius: 4 }}
        >
          再砍一件 →
        </button>
        <button className="brutal w-full bg-toy-white py-4 font-display text-lg uppercase tracking-tight text-toy-black" style={{ borderRadius: 4 }}>
          分享战绩
        </button>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex">
      <span className="w-14 font-mono text-[11px] uppercase tracking-widest text-text-secondary">{label}</span>
      <span className="flex-1 text-toy-black">{value}</span>
    </div>
  )
}

function ScriptRow({ script, lang, langName, timbre }: { script: ScriptCard; lang: string; langName: string; timbre: string }) {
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
          timbre={timbre}
          size="sm"
        />
      </div>
    </div>
  )
}
