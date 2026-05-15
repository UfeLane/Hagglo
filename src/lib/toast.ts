/**
 * 极简事件总线式 Toast。
 *
 * 用法：
 *   showToast('已复制 ✓', { detail: '原文 + 中文' })
 *   showToast('当前设备没装泰语', { type: 'warn' })
 *
 * UI 渲染交给 <ToastHost />，挂在 App 顶层。
 */

export type ToastType = 'info' | 'success' | 'warn' | 'error'

export interface ToastPayload {
  id: number
  message: string
  detail?: string
  type: ToastType
  durationMs: number
}

type Listener = (t: ToastPayload) => void

let __seq = 0
const listeners = new Set<Listener>()

export function subscribeToast(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function showToast(
  message: string,
  opts?: { detail?: string; type?: ToastType; durationMs?: number }
) {
  const t: ToastPayload = {
    id: ++__seq,
    message,
    detail: opts?.detail,
    type: opts?.type ?? 'info',
    durationMs: opts?.durationMs ?? 2400
  }
  listeners.forEach((fn) => fn(t))
}
