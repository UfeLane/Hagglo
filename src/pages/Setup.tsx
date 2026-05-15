import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COUNTRIES, DEFAULT_COUNTRY, getCountryByCode } from '../data/countries'
import { loadContext, saveContext } from '../lib/context'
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
  const [showMap, setShowMap] = useState(false)
  const [locateMsg, setLocateMsg] = useState<string | null>(null)

  // 记录用户是否手动改过这些字段；只要改过就不再被切国家自动覆盖
  const dirtyItem = useRef(!!initial.item)
  const dirtyMarket = useRef(!!initial.market)
  const dirtyAsk = useRef(!!initial.askPrice)

  const country = getCountryByCode(countryCode) || COUNTRIES[0]

  // 切国家：未手动编辑过的字段，自动同步到该国家的示例
  useEffect(() => {
    if (!dirtyItem.current) setItem(country.exampleItem)
    if (!dirtyMarket.current) setMarket(country.sampleCity)
    if (!dirtyAsk.current) setAskPrice(country.exampleAskPrice)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryCode])

  useEffect(() => {
    saveContext({ countryCode, item, market, marketNote, askPrice, targetPrice })
  }, [countryCode, item, market, marketNote, askPrice, targetPrice])

  const canSubmit = !!item.trim() && !!market.trim() && !!askPrice.trim()

  return (
    <div className="flex min-h-screen flex-col bg-surface-base">
      {/* 顶部小标识 */}
      <div className="px-4 pt-3 pb-1">
        <div className="text-base font-semibold text-ink-primary">砍价助手</div>
        <div className="text-xs text-ink-secondary">海外集市 / 夜市必备</div>
      </div>

      {/* 主标题区（绿色渐变） */}
      <header className="mx-4 rounded-md bg-grad-brand px-4 py-6 text-center text-white shadow-md">
        <h1 className="text-2xl font-bold tracking-wide">砍价助手</h1>
        <p className="mt-1 text-xs text-white/85">海外旅行必备</p>
      </header>

      {/* 表单卡片 */}
      <section className="mx-4 mt-4 rounded-md bg-surface-card p-5 shadow-md">
        {/* 目的地 */}
        <Field label="📍 目的地">
          <div className="relative">
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full appearance-none rounded-md border border-line bg-white px-3 py-3 pr-9 text-sm text-ink-primary outline-none focus:border-brand"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path d="M5.5 7.5L10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" fill="none" />
            </svg>
          </div>
        </Field>

        {/* 你想买什么 */}
        <Field label="🛍️ 你想买什么">
          <input
            value={item}
            onChange={(e) => {
              dirtyItem.current = true
              setItem(e.target.value)
            }}
            placeholder={`例如：${country.exampleItem}`}
            className="w-full rounded-md border border-line bg-white px-3 py-3 text-sm text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
          />
        </Field>

        {/* 购买场景（自由文本 + 地图选点） */}
        <Field
          label="🎯 购买场景"
          right={
            <button
              type="button"
              onClick={() => setShowMap(true)}
              className="text-xs text-brand active:opacity-70"
            >
              🗺 地图选点
            </button>
          }
        >
          <input
            value={market}
            onChange={(e) => {
              dirtyMarket.current = true
              setMarket(e.target.value)
            }}
            placeholder={`例如：${country.sampleCity}`}
            className="w-full rounded-md border border-line bg-white px-3 py-3 text-sm text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
          />
          {locateMsg && (
            <div className="mt-1 text-xs text-ink-tertiary">{locateMsg}</div>
          )}
          {/* 补充说明（可选） */}
          <input
            value={marketNote}
            onChange={(e) => setMarketNote(e.target.value)}
            placeholder={`补充：例如 ${country.exampleStallNote}（可选）`}
            className="mt-2 w-full rounded-md border border-line bg-white px-3 py-2 text-xs text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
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
            placeholder={`例如：${country.exampleAskPrice}`}
          />
        </Field>

        {/* 目标价格（选填） */}
        <Field label="💎 目标价格" optional last>
          <PriceInput
            value={targetPrice}
            onChange={setTargetPrice}
            currency={country.currency}
            placeholder="心里想砍到的数（选填）"
          />
        </Field>
      </section>

      {/* 当地砍价文化要点 */}
      <section
        className="mx-4 mt-4 border border-line bg-grad-card px-4 py-3 shadow-sm"
        style={{ borderRadius: 14 }}
      >
        <div className="text-xs font-medium text-gold-deep">
          {country.flag} 在{country.name}砍价的小提示
        </div>
        <div className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
          {country.cultureTip}
        </div>
      </section>

      {/* 主 CTA：金色渐变 */}
      <button
        onClick={() => canSubmit && navigate('/bargain')}
        disabled={!canSubmit}
        className="mx-4 mt-6 w-[calc(100%-2rem)] rounded-full bg-grad-gold py-4 text-base font-bold text-ink-primary shadow-md active:opacity-90 disabled:opacity-50"
      >
        开始砍价 →
      </button>

      <p className="mt-4 mb-8 text-center text-sm text-ink-tertiary">
        已帮助 2,847 位旅行者成功砍价 🎒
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
            // 如果反查到的国家与当前不一致，提示一下并自动切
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

function Field({
  label,
  children,
  last,
  optional,
  right
}: {
  label: string
  children: React.ReactNode
  last?: boolean
  optional?: boolean
  right?: React.ReactNode
}) {
  return (
    <div className={last ? '' : 'mb-5'}>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <span>{label}</span>
          {optional && (
            <span
              className="bg-line px-1.5 py-0.5 text-[10px] text-ink-secondary"
              style={{ borderRadius: 4 }}
            >
              选填
            </span>
          )}
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

function PriceInput({
  value,
  onChange,
  currency,
  placeholder
}: {
  value: string
  onChange: (v: string) => void
  currency: string
  placeholder?: string
}) {
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        className="w-full rounded-md border border-line bg-white px-3 py-3 pr-10 text-sm text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-tertiary">
        {currency}
      </span>
    </div>
  )
}
