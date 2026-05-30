/**
 * 跨页面共享当前砍价上下文。
 * 用 sessionStorage 简单实现，关闭页签自动清空。
 */
import { COUNTRIES, CountryOption, DEFAULT_COUNTRY, getCountryByCode } from '../data/countries'

/** 音色：6 选 1。三个年龄段（少年/青年/老年）× 男/女，左女右男排列。 */
export type VoiceTimbre =
  | 'female-junior'  // 少年女声
  | 'male-junior'    // 少年男声
  | 'female-young'   // 青年女声
  | 'male-young'     // 青年男声
  | 'female-old'     // 老年女声
  | 'male-old'       // 老年男声

/** 顺序：第一行女（少/青/老），第二行男（少/青/老），3 列网格 */
export const TIMBRE_OPTIONS: { value: VoiceTimbre; icon: string; label: string }[] = [
  { value: 'female-junior', icon: '👧', label: '少年女' },
  { value: 'female-young',  icon: '👩', label: '青年女' },
  { value: 'female-old',    icon: '👵', label: '老年女' },
  { value: 'male-junior',   icon: '👦', label: '少年男' },
  { value: 'male-young',    icon: '👨', label: '青年男' },
  { value: 'male-old',      icon: '👴', label: '老年男' },
]

const DEFAULT_TIMBRE: VoiceTimbre = 'female-young'

export interface BargainContext {
  countryCode: string
  item: string
  market: string
  /** 摊位 / 入口位置等手动补充，AI 会一起带上 */
  marketNote: string
  askPrice: string
  targetPrice: string
  /** 我（用户）砍价时朗读用的音色 */
  voiceTimbre: VoiceTimbre
  /** Bargain 页生成的最近一次话术（给 Result 页展示用，不再硬编码泰语） */
  lastScripts?: { id: string; th: string; cn: string }[]
}

const KEY = 'hagglego.context.v1'

const DEFAULT: BargainContext = {
  countryCode: DEFAULT_COUNTRY.code,
  item: '',
  market: '',
  marketNote: '',
  askPrice: '',
  targetPrice: '',
  voiceTimbre: DEFAULT_TIMBRE,
}

export function loadContext(): BargainContext {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const parsed = JSON.parse(raw)
    // 兼容旧字段：voiceGender → 新 voiceTimbre；旧 timbre 风格名 → 新年龄名
    if (!parsed.voiceTimbre && parsed.voiceGender) {
      parsed.voiceTimbre = parsed.voiceGender === 'male' ? 'male-young' : 'female-young'
    }
    const timbreMigrate: Record<string, VoiceTimbre> = {
      'female-bright': 'female-junior',
      'female-soft':   'female-young',
      'female-mid':    'female-young',
      'female-mature': 'female-old',
      'male-bright':   'male-junior',
      'male-mid':      'male-young',
      'male-deep':     'male-old',
    }
    if (parsed.voiceTimbre && timbreMigrate[parsed.voiceTimbre]) {
      parsed.voiceTimbre = timbreMigrate[parsed.voiceTimbre]
    }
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
