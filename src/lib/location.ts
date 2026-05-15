/**
 * 浏览器定位 + OpenStreetMap Nominatim 反查地名。
 *
 * Nominatim 完全免费，但有使用条款（限速 1 req/s，需带 UA）。
 * 高频/商用建议换高德、Mapbox、Google。
 */

export interface LocateResult {
  lat: number
  lng: number
  /** 形如「曼谷 帕都南区」「Bangkok Chinatown」 */
  display: string
  /** 国家 ISO-2，例如 'TH' */
  countryCode?: string
}

export function getCurrentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('当前设备不支持定位'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error(translateGeoErr(err))),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 }
    )
  })
}

export async function reverseGeocode(lat: number, lng: number): Promise<LocateResult> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lng))
  url.searchParams.set('accept-language', 'zh-CN')
  url.searchParams.set('zoom', '14')

  const res = await fetch(url.toString(), {
    headers: { 'Accept': 'application/json' }
  })
  if (!res.ok) throw new Error('反向地理编码失败：' + res.status)
  const data = await res.json()
  const a = data.address || {}
  // 优先选择 city/town/suburb 这类用户能看懂的字段
  const main =
    a.market || a.shop || a.suburb || a.neighbourhood || a.city || a.town || a.village || a.county || ''
  const sub = a.suburb && main !== a.suburb ? ` ${a.suburb}` : ''
  const display = main ? `${main}${sub}`.trim() : data.display_name?.split(',').slice(0, 2).join(' ').trim() || ''
  return {
    lat,
    lng,
    display,
    countryCode: (a.country_code || '').toUpperCase()
  }
}

export async function locateAndDescribe(): Promise<LocateResult> {
  const { lat, lng } = await getCurrentPosition()
  return reverseGeocode(lat, lng)
}

/** 关键词搜索（正向地理编码）。例如「曼谷夜市」「Grand Bazaar」 */
export async function searchPlaces(query: string, opts?: { countryCode?: string; limit?: number }): Promise<LocateResult[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('q', query)
  url.searchParams.set('limit', String(opts?.limit ?? 6))
  url.searchParams.set('accept-language', 'zh-CN')
  if (opts?.countryCode) url.searchParams.set('countrycodes', opts.countryCode.toLowerCase())

  const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error('搜索失败：' + res.status)
  const arr = await res.json()
  return (arr as any[]).map((it) => ({
    lat: parseFloat(it.lat),
    lng: parseFloat(it.lon),
    display: it.display_name?.split(',').slice(0, 2).join(' ').trim() || it.display_name || query,
    countryCode: (it.address?.country_code || '').toUpperCase()
  }))
}

function translateGeoErr(err: GeolocationPositionError): string {
  switch (err.code) {
    case 1: return '定位被拒绝，请在浏览器设置里允许位置权限'
    case 2: return '暂时拿不到位置，换个网络再试'
    case 3: return '定位超时'
    default: return '定位失败'
  }
}

// =============== 附近市场 POI ===============

export interface NearbyMarket {
  id: string          // 形如 'node/123456'
  lat: number
  lng: number
  name: string        // 优先中文名 → 英文名 → 默认名
  category: string    // marketplace / mall / market / bazaar / night_market
}

/**
 * 用 Overpass API 查附近 N 米内的市场类 POI。
 * 免费公共端点，限速宽松；商用建议自建 Overpass 或换高德/Google POI。
 *
 * 覆盖：amenity=marketplace、shop=mall、tourism=market、place=square 等典型标签。
 */
export async function findNearbyMarkets(
  lat: number,
  lng: number,
  radiusM = 2500
): Promise<NearbyMarket[]> {
  const query = `
    [out:json][timeout:15];
    (
      node["amenity"="marketplace"](around:${radiusM},${lat},${lng});
      way["amenity"="marketplace"](around:${radiusM},${lat},${lng});
      node["shop"="mall"](around:${radiusM},${lat},${lng});
      node["tourism"="market"](around:${radiusM},${lat},${lng});
      node["shop"="bazaar"](around:${radiusM},${lat},${lng});
      way["shop"="bazaar"](around:${radiusM},${lat},${lng});
    );
    out center 30;
  `.trim()

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query)
  })
  if (!res.ok) throw new Error('Overpass 查询失败：' + res.status)
  const data = await res.json()

  const arr: NearbyMarket[] = []
  for (const el of (data.elements || []) as any[]) {
    const tags = el.tags || {}
    const name =
      tags['name:zh'] ||
      tags['name:zh-Hans'] ||
      tags['name:en'] ||
      tags.name ||
      tags['int_name'] ||
      ''
    if (!name) continue
    const lat2 = el.lat ?? el.center?.lat
    const lng2 = el.lon ?? el.center?.lon
    if (typeof lat2 !== 'number' || typeof lng2 !== 'number') continue
    arr.push({
      id: `${el.type}/${el.id}`,
      lat: lat2,
      lng: lng2,
      name,
      category:
        tags.amenity === 'marketplace'
          ? 'marketplace'
          : tags.tourism === 'market'
            ? 'market'
            : tags.shop === 'mall'
              ? 'mall'
              : tags.shop === 'bazaar'
                ? 'bazaar'
                : 'market'
    })
  }
  // 按距离粗略排序
  arr.sort((a, b) => sqDist(a.lat, a.lng, lat, lng) - sqDist(b.lat, b.lng, lat, lng))
  return arr.slice(0, 20)
}

function sqDist(a: number, b: number, c: number, d: number) {
  const dx = a - c
  const dy = b - d
  return dx * dx + dy * dy
}
