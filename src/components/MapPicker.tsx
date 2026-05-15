import { useEffect, useRef, useState } from 'react'
import {
  findNearbyMarkets,
  getCurrentPosition,
  LocateResult,
  NearbyMarket,
  reverseGeocode,
  searchPlaces
} from '../lib/location'

interface MapPickerProps {
  countryCode?: string
  fallbackCenter?: { lat: number; lng: number; zoom?: number }
  initialQuery?: string
  onCancel: () => void
  onConfirm: (place: LocateResult) => void
}

const CAT_LABEL: Record<string, string> = {
  marketplace: '市场',
  market: '市场',
  mall: '商场',
  bazaar: '集市'
}

export default function MapPicker({
  countryCode,
  fallbackCenter,
  initialQuery,
  onCancel,
  onConfirm
}: MapPickerProps) {
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)
  const poiLayerRef = useRef<any>(null)

  const [picked, setPicked] = useState<LocateResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState(initialQuery || '')
  const [results, setResults] = useState<LocateResult[]>([])
  const [searching, setSearching] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [nearby, setNearby] = useState<NearbyMarket[]>([])
  const [nearbyLoading, setNearbyLoading] = useState(false)

  // 初始化地图
  useEffect(() => {
    if (!window.L || !mapEl.current) {
      const t = setInterval(() => {
        if (window.L && mapEl.current && !mapRef.current) {
          init()
          clearInterval(t)
        }
      }, 200)
      return () => clearInterval(t)
    }
    init()

    async function init() {
      const L = window.L
      const center = fallbackCenter || { lat: 13.7563, lng: 100.5018, zoom: 13 }
      const map = L.map(mapEl.current!, {
        zoomControl: true,
        attributionControl: false
      }).setView([center.lat, center.lng], center.zoom ?? 13)

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap'
      }).addTo(map)

      const marker = L.marker([center.lat, center.lng], { draggable: true }).addTo(map)
      const poiLayer = L.layerGroup().addTo(map)

      marker.on('dragend', async () => {
        const ll = marker.getLatLng()
        await updateFromLatLng(ll.lat, ll.lng)
      })
      map.on('click', async (e: any) => {
        marker.setLatLng(e.latlng)
        await updateFromLatLng(e.latlng.lat, e.latlng.lng)
      })

      // 地图停止移动后刷新附近市场
      let moveTimer: any = null
      map.on('moveend', () => {
        clearTimeout(moveTimer)
        moveTimer = setTimeout(() => {
          const c = map.getCenter()
          loadNearby(c.lat, c.lng)
        }, 500)
      })

      mapRef.current = map
      markerRef.current = marker
      poiLayerRef.current = poiLayer

      // 进来先尝试浏览器定位
      try {
        const { lat, lng } = await getCurrentPosition()
        marker.setLatLng([lat, lng])
        map.setView([lat, lng], 15)
        await updateFromLatLng(lat, lng)
        loadNearby(lat, lng)
      } catch {
        await updateFromLatLng(center.lat, center.lng)
        loadNearby(center.lat, center.lng)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updateFromLatLng = async (lat: number, lng: number) => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const r = await reverseGeocode(lat, lng)
      setPicked({ ...r, lat, lng })
    } catch (e: any) {
      setPicked({ lat, lng, display: `${lat.toFixed(4)}, ${lng.toFixed(4)}` })
      setErrorMsg(e?.message || '反查失败')
    } finally {
      setLoading(false)
    }
  }

  // 拉附近市场并渲染绿色图钉
  const loadNearby = async (lat: number, lng: number) => {
    setNearbyLoading(true)
    try {
      const list = await findNearbyMarkets(lat, lng, 2500)
      setNearby(list)
      drawPois(list)
    } catch {
      // overpass 偶尔挂，静默
    } finally {
      setNearbyLoading(false)
    }
  }

  const drawPois = (list: NearbyMarket[]) => {
    const L = window.L
    if (!L || !poiLayerRef.current) return
    poiLayerRef.current.clearLayers()
    list.forEach((p) => {
      const cm = L.circleMarker([p.lat, p.lng], {
        radius: 8,
        color: '#6A8C37',
        weight: 3,
        fillColor: '#fff',
        fillOpacity: 1
      })
      cm.bindTooltip(p.name, { direction: 'top', offset: [0, -6] })
      cm.on('click', () => selectPoi(p))
      cm.addTo(poiLayerRef.current)
    })
  }

  const selectPoi = (p: NearbyMarket) => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([p.lat, p.lng])
      mapRef.current.setView([p.lat, p.lng], 17)
    }
    setPicked({
      lat: p.lat,
      lng: p.lng,
      display: p.name
    })
  }

  const doSearch = async () => {
    const q = search.trim()
    if (!q) return
    setSearching(true)
    setErrorMsg(null)
    try {
      const list = await searchPlaces(q, { countryCode })
      setResults(list)
      if (list.length > 0) {
        const first = list[0]
        flyTo(first.lat, first.lng)
        await updateFromLatLng(first.lat, first.lng)
        loadNearby(first.lat, first.lng)
      } else {
        setErrorMsg('没找到相关地点，换个关键词试试')
      }
    } catch (e: any) {
      setErrorMsg(e?.message || '搜索失败')
    } finally {
      setSearching(false)
    }
  }

  const flyTo = (lat: number, lng: number) => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.setView([lat, lng], 16)
    }
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col bg-white">
      <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
        <button onClick={onCancel} className="text-sm text-ink-secondary">
          取消
        </button>
        <div className="text-base font-semibold text-ink-primary">选择市场位置</div>
        <button
          onClick={() => picked && onConfirm(picked)}
          disabled={!picked}
          className="text-sm font-semibold text-brand disabled:text-ink-tertiary"
        >
          确认
        </button>
      </header>

      {/* 搜索条 */}
      <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && doSearch()}
          placeholder="搜索市场 / 街区，例如 Grand Bazaar"
          className="flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-tertiary outline-none focus:border-brand"
        />
        <button
          onClick={doSearch}
          disabled={searching}
          className="rounded-full bg-brand-tint px-3 py-2 text-xs font-medium text-brand active:opacity-80 disabled:opacity-60"
        >
          {searching ? '搜索中…' : '搜索'}
        </button>
      </div>

      {/* 搜索结果列表 */}
      {results.length > 0 && (
        <div className="max-h-44 overflow-y-auto border-b border-line bg-white">
          {results.map((r, i) => (
            <button
              key={i}
              onClick={async () => {
                setResults([])
                flyTo(r.lat, r.lng)
                await updateFromLatLng(r.lat, r.lng)
                loadNearby(r.lat, r.lng)
              }}
              className="flex w-full items-start gap-2 border-b border-line px-4 py-2 text-left text-sm last:border-b-0 active:bg-surface-base"
            >
              <span>📍</span>
              <span className="flex-1 text-ink-primary">{r.display}</span>
            </button>
          ))}
        </div>
      )}

      {/* 附近市场（横向 chip 列表） */}
      <div className="border-b border-line bg-white">
        <div className="flex items-center justify-between px-4 pt-2 pb-1">
          <div className="text-xs font-medium text-ink-secondary">
            🟢 附近的市场
          </div>
          <div className="text-[10px] text-ink-tertiary">
            {nearbyLoading ? '搜索中…' : nearby.length === 0 ? '没找到，可拖动地图重试' : `共 ${nearby.length} 处`}
          </div>
        </div>
        {nearby.length > 0 && (
          <div className="flex gap-2 overflow-x-auto px-4 pb-2">
            {nearby.map((p) => (
              <button
                key={p.id}
                onClick={() => selectPoi(p)}
                className={
                  'shrink-0 border bg-white px-3 py-1.5 text-xs ' +
                  (picked?.display === p.name
                    ? 'border-brand bg-brand-tint text-brand'
                    : 'border-line text-ink-primary')
                }
                style={{ borderRadius: 9999 }}
              >
                {iconForCategory(p.category)} {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 地图 */}
      <div className="relative flex-1">
        <div ref={mapEl} className="h-full w-full" />
        <div className="pointer-events-none absolute right-2 top-2 rounded bg-white/90 px-2 py-1 text-[10px] text-ink-secondary shadow-sm">
          拖图钉/点 POI/点空白都行
        </div>
      </div>

      {/* 底部当前选中 */}
      <div className="border-t border-line bg-white px-4 py-3">
        <div className="text-xs text-ink-tertiary">当前选中</div>
        <div className="mt-1 truncate text-sm font-medium text-ink-primary">
          {loading ? '解析中…' : picked?.display || '尚未选择'}
        </div>
        {errorMsg && <div className="mt-1 text-xs text-action">{errorMsg}</div>}
        <button
          onClick={() => picked && onConfirm(picked)}
          disabled={!picked}
          className="mt-3 w-full rounded-full bg-grad-action py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
        >
          使用这个位置
        </button>
      </div>
    </div>
  )
}

function iconForCategory(c: string): string {
  if (c === 'mall') return '🏬'
  if (c === 'bazaar') return '🕌'
  return '🏪'
}
