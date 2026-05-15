import { useEffect, useState } from 'react'
import { subscribeToast, ToastPayload, ToastType } from '../lib/toast'

const TYPE_STYLES: Record<ToastType, { bg: string; color: string; icon: string }> = {
  info:    { bg: '#1C1A12', color: '#FFFFFF', icon: '💬' },
  success: { bg: '#6A8C37', color: '#FFFFFF', icon: '✓' },
  warn:    { bg: '#BF9A2C', color: '#FFFFFF', icon: '⚠️' },
  error:   { bg: '#A63117', color: '#FFFFFF', icon: '✕' }
}

export default function ToastHost() {
  const [items, setItems] = useState<ToastPayload[]>([])

  useEffect(() => {
    return subscribeToast((t) => {
      setItems((arr) => [...arr, t])
      setTimeout(() => {
        setItems((arr) => arr.filter((x) => x.id !== t.id))
      }, t.durationMs)
    })
  }, [])

  if (items.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] mx-auto flex max-w-[480px] flex-col items-center gap-2 px-4">
      {items.map((t) => {
        const s = TYPE_STYLES[t.type]
        return (
          <div
            key={t.id}
            className="pointer-events-auto w-full max-w-sm rounded-md px-4 py-3 text-sm shadow-lg animate-rise-in"
            style={{ background: s.bg, color: s.color }}
          >
            <div className="flex items-start gap-2">
              <span className="leading-5">{s.icon}</span>
              <div className="flex-1">
                <div className="font-medium leading-5">{t.message}</div>
                {t.detail && (
                  <div className="mt-0.5 text-xs opacity-85 break-words">{t.detail}</div>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
