/**
 * 跨页面共享当前砍价上下文。
 * 用 sessionStorage 简单实现，关闭页签自动清空。
 */
import { COUNTRIES, CountryOption, DEFAULT_COUNTRY, getCountryByCode } from '../data/countries'

export interface BargainContext {
  countryCode: string
  item: string
  market: string
  /** 摊位 / 入口位置等手动补充，AI 会一起带上 */
  marketNote: string
  askPrice: string
  targetPrice: string
}

const KEY = 'hagglego.context.v1'

const DEFAULT: BargainContext = {
  countryCode: DEFAULT_COUNTRY.code,
  item: '',
  market: '',
  marketNote: '',
  askPrice: '',
  targetPrice: ''
}

export function loadContext(): BargainContext {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const parsed = JSON.parse(raw)
    return { ...DEFAULT, ...parsed }
  } catch {
    return DEFAULT
  }
}

export function saveContext(ctx: BargainContext) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ctx))
  } catch {
    /* noop */
  }
}

export function getCountry(ctx: BargainContext): CountryOption {
  return getCountryByCode(ctx.countryCode) || COUNTRIES[0]
}
