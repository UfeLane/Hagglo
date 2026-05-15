import { ReactNode } from 'react'

interface LayoutProps {
  children: ReactNode
}

/**
 * 移动端外壳：限定最大宽度，居中，模拟手机屏。
 * 真机访问时也会自然适配 100vw。
 */
export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen w-full bg-surface-base">
      <div className="mx-auto min-h-screen w-full max-w-[480px] bg-surface-base shadow-sm">
        {children}
      </div>
    </div>
  )
}
