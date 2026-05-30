import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COUNTRIES, DEFAULT_COUNTRY, getCountryByCode } from '../data/countries'
import { loadContext, saveContext, TIMBRE_OPTIONS, VoiceTimbre } from '../lib/context'
import { speak, stopSpeaking } from '../lib/speech'
import MapPicker from '../components/MapPicker'

export default function Setup() {
  const navigate = useNavigate()
  const initial = useMemo(() => loadContext(), [])
  const initialCountry = getCountryByCode(initial.countryCode) || DEFAULT_COUNTRY

  const [countryCode, setCountryCode] = useState(initial.countryCode)
  const [item, setItem] = useState(initial.item || initialCountry.exampleItem)
  const [market, setMarket] = useState(initial.market || initialCountry.sampleCity)
  const [marketNote, setMarketNote] = useState(initial.marketNote || '')
  const [askPrice, setAskPrice] = useState(initial.askPrice || initialCountry.exampleAskPrice)
  const [targetPrice, setTargetPrice] = useState(initial.targetPrice || '')
  const [voiceTimbre, setVoiceTimbre] = useState<VoiceTimbre>(initial.voiceTimbre || 'female-young')
  const [showMap, setShowMap] = useState(false)
  const [locateMsg, setLocateMsg] = useState<string | null>(null)

  // 用户手动改过的字段不再被切国家自动覆盖
  const dirtyItem = useRef(!!initial.item)
  const dirtyMarket = useRef(!!initial.market)
  const dirtyAsk = useRef(!!initial.askPrice)

  const country = getCountryByCode(countryCode) || COUNTRIES[0]

  useEffect(() => {
    if (!dirtyItem.current) setItem(country.exampleItem)
    if (!dirtyMarket.current) setMarket(country.sampleCity)
    if (!dirtyAsk.current) setAskPrice(country.exampleAskPrice)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryCode])

  useEffect(() => {
    saveContext({ countryCode, item, market, marketNote, askPrice, targetPrice, voiceTimbre })
  }, [countryCode, item, market, marketNote, askPrice, targetPrice, voiceTimbre])

  const canSubmit = !!item.trim() && !!market.trim() && !!askPrice.trim()

  // 试听 "哈喽，你好呀" — 切音色或主动按下都触发
  const [previewKey, setPreviewKey] = useState<VoiceTimbre | null>(null)
  const previewSample = async (t: VoiceTimbre) => {
    stopSpeaking()
    setPreviewKey(t)
    const h = speak('哈喽，你好呀', 'zh-CN', { timbre: t })
    await h.done
    setPreviewKey((cur) => (cur === t ? null : cur))
  }

  const handleTimbreClick = (t: VoiceTimbre) => {
    setVoiceTimbre(t)
    previewSample(t)
  }

  return (
    <div className="app-shell flex min-h-screen flex-col bg-bg-base">
      {/* 顶部：玩具主义双色斜切横幅 */}
      <header className="pt-safe header-diagonal border-b-[3px] border-toy-black px-4 pb-3">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-lg leading-none text-toy-white tracking-tight" style={{ textShadow: '2px 2px 0 #121212' }}>HAGGLO</span>
          <span className="font-mono text-[10px] uppercase tracking-widest text-toy-black">v0.2 · BARGAIN.OS</span>
        </div>
      </header>

      {/* Hero 卡片 */}
      <section className="mx-4 mt-5">
        <div className="toyist-warm relative bg-toy-white px-5 py-7 text-center" style={{ borderRadius: 4 }}>
          {/* 角落贴纸 */}
          <span className="sticker absolute -left-3 -top-3 rotate-[-12deg] animate-sticker-bounce">✈️</span>
          <span className="sticker absolute -right-3 -top-2 rotate-[8deg]">💸</span>
          <span className="sticker absolute -bottom-3 left-6 rotate-[-6deg]">🎒</span>

          <h1 className="font-display text-5xl leading-none tracking-tight text-toy-black">
            HAGGLO
          </h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-text-secondary">
            海外旅行议价小参谋
          </p>
          <p className="mt-3 text-sm text-toy-black">
            录音 → 翻译 → AI 话术 → 砍到底
          </p>
        </div>
      </section>

      {/* 表单区 */}
      <section className="mx-4 mt-5 space-y-4">
        {/* 目的地 */}
        <Field label="📍 目的地" sticker="🌐">
          <div className="relative">
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="input-line w-full appearance-none px-4 py-3.5 pr-10 font-sans text-sm font-semibold text-toy-black"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag}  {c.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-base text-toy-black">
              ▼
            </span>
          </div>
        </Field>

        {/* 你想买什么 */}
        <Field label="🛍️ 你想买什么">
          <BrutalInput
            value={item}
            onChange={(e) => {
              dirtyItem.current = true
              setItem(e.target.value)
            }}
            placeholder={`例如：${country.exampleItem}`}
          />
        </Field>

        {/* 购买场景 */}
        <Field
          label="🎯 购买场景"
          right={
            <button
              type="button"
              onClick={() => setShowMap(true)}
              className="border-[2.5px] border-toy-black bg-gold-tint px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-toy-black active:translate-x-[1px] active:translate-y-[1px]"
              style={{ borderRadius: 2 }}
            >
              🗺 地图
            </button>
          }
        >
          <BrutalInput
            value={market}
            onChange={(e) => {
              dirtyMarket.current = true
              setMarket(e.target.value)
            }}
            placeholder={`例如：${country.sampleCity}`}
          />
          {locateMsg && (
            <div className="mt-1.5 inline-block border-[2px] border-toy-black bg-gold-tint px-2 py-0.5 text-[11px] font-semibold text-toy-black" style={{ borderRadius: 2 }}>
              {locateMsg}
            </div>
          )}
          <input
            value={marketNote}
            onChange={(e) => setMarketNote(e.target.value)}
            placeholder={`补充：${country.exampleStallNote}（可选）`}
            className="input-line mt-2 w-full px-3 py-2.5 text-xs text-toy-black placeholder:text-text-secondary"
          />
        </Field>

        {/* 老板要价 */}
        <Field label="💰 老板要价">
          <PriceInput
            value={askPrice}
            onChange={(v) => {
              dirtyAsk.current = true
              setAskPrice(v)
            }}
            currency={country.currency}
            placeholder={country.exampleAskPrice}
          />
        </Field>

        {/* 目标价格（选填） */}
        <Field label="💎 目标价格" optional>
          <PriceInput
            value={targetPrice}
            onChange={setTargetPrice}
            currency={country.currency}
            placeholder="心里想砍到的数"
          />
        </Field>

        {/* 我的音色：3 列 × 2 行（一行女 / 一行男） */}
        <Field label="🎙️ 我的音色">
          <div className="grid grid-cols-3 gap-2">
            {TIMBRE_OPTIONS.map((opt) => (
              <TimbreButton
                key={opt.value}
                active={voiceTimbre === opt.value}
                playing={previewKey === opt.value}
                onClick={() => handleTimbreClick(opt.value)}
                icon={opt.icon}
                label={opt.label}
              />
            ))}
          </div>
          <div className="mt-2 text-[11px] text-text-secondary">
            点哪个就试听一句「哈喽，你好呀」
          </div>
        </Field>
      </section>

      {/* 当地砍价文化要点：明金虚线小卡 */}
      <section className="mx-4 mt-5">
        <div className="toyist-accent bg-bg-highlight px-4 py-3" style={{ borderRadius: 4 }}>
          <div className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-toy-black">
            <span>{country.flag}</span>
            <span>在 {country.name} 砍价</span>
          </div>
          <div className="mt-1.5 text-xs leading-relaxed text-toy-black">
            {country.cultureTip}
          </div>
        </div>
      </section>

      {/* 主 CTA：橄榄绿（用内联 style 写死，不让 Tailwind 缓存坑爹） */}
      <div className="mx-4 mt-7">
        <button
          onClick={() => canSubmit && navigate('/bargain')}
          disabled={!canSubmit}
          className="w-full px-4 py-5 font-display text-2xl uppercase tracking-tight transition-all active:translate-x-[2px] active:translate-y-[2px]"
          style={{
            borderRadius: 4,
            border: '3px solid #121212',
            background: canSubmit ? '#6A8C37' : '#FFFDF2',
            color: canSubmit ? '#FFFFFF' : '#BF9A2C',
            boxShadow: '4px 4px 0 0 #121212',
            cursor: canSubmit ? 'pointer' : 'not-allowed',
          }}
        >
          {canSubmit ? '开始砍价 →' : '⚠ 请先填商品 / 场景 / 标价'}
        </button>
      </div>

      <p className="mt-5 mb-10 text-center text-xs text-text-secondary">
        已帮助 <span className="font-mono font-bold text-toy-black">2,847</span> 位旅行者成功砍价 🎒
      </p>

      {/* 地图选点弹窗 */}
      {showMap && (
        <MapPicker
          countryCode={country.code}
          fallbackCenter={{ lat: country.center.lat, lng: country.center.lng, zoom: 13 }}
          initialQuery={market}
          onCancel={() => setShowMap(false)}
          onConfirm={(p) => {
            setMarket(p.display)
            if (p.countryCode && p.countryCode !== countryCode) {
              const matched = COUNTRIES.find((c) => c.code === p.countryCode)
              if (matched) {
                setCountryCode(matched.code)
                setLocateMsg(`已自动切到 ${matched.flag} ${matched.name}`)
              }
            } else {
              setLocateMsg(null)
            }
            setShowMap(false)
          }}
        />
      )}
    </div>
  )
}

// ---------- 子组件 ----------

function Field({
  label,
  children,
  optional,
  right,
  sticker,
}: {
  label: string
  children: React.ReactNode
  optional?: boolean
  right?: React.ReactNode
  sticker?: string
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm uppercase tracking-wider text-toy-black">{label}</span>
          {optional && (
            <span className="border-[2px] border-toy-black bg-toy-white px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-toy-black" style={{ borderRadius: 2 }}>
              选填
            </span>
          )}
          {sticker && <span className="sticker text-base">{sticker}</span>}
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

function BrutalInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={
        'input-line w-full px-3 py-3 text-sm font-medium text-toy-black placeholder:text-text-secondary ' +
        (props.className || '')
      }
      style={props.style}
    />
  )
}

function PriceInput({
  value,
  onChange,
  currency,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  currency: string
  placeholder?: string
}) {
  return (
    <div className="relative flex">
      <span
        className="input-line flex items-center justify-center bg-toy-white px-3 font-mono text-base font-bold text-toy-black"
        style={{ borderRadius: '8px 0 0 8px', borderRight: 'none', minWidth: 56 }}
      >
        {currency}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        className="input-line w-full px-4 py-3.5 font-mono text-lg font-bold text-toy-black placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-text-secondary"
        style={{ borderRadius: '0 8px 8px 0', borderLeft: 'none' }}
      />
    </div>
  )
}

function TimbreButton({
  active,
  playing,
  onClick,
  icon,
  label,
}: {
  active: boolean
  playing: boolean
  onClick: () => void
  icon: string
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        'input-line relative flex flex-col items-center gap-1 px-1 py-3 transition-colors ' +
        (active ? 'bg-gold-tint' : 'bg-toy-white')
      }
      style={{ borderRadius: 8 }}
    >
      <span className={'text-2xl leading-none ' + (playing ? 'animate-pulse' : '')}>{icon}</span>
      <span className="font-display text-[11px] leading-tight text-toy-black">{label}</span>
      {playing && (
        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center border-[1.5px] border-toy-black bg-combat font-mono text-[8px] text-toy-white animate-pulse" style={{ borderRadius: 2 }}>
          🔊
        </span>
      )}
    </button>
  )
}
