import { useEffect } from 'react'
import type { JSX } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePracticeStore } from '@/store/usePracticeStore'
import { useThemeStore } from '@/store/useThemeStore'

export default function App(): JSX.Element {
  const bootstrap = useLibraryStore((state) => state.bootstrap)
  const bootstrapPractice = usePracticeStore((state) => state.bootstrap)
  const initTheme = useThemeStore((state) => state.init)
  const activePractice = usePracticeStore((state) => state.active)
  const tick = usePracticeStore((state) => state.tick)

  useEffect(() => {
    void initTheme()
    void bootstrap()
    void bootstrapPractice()
  }, [initTheme, bootstrap, bootstrapPractice])

  useEffect(() => {
    if (!activePractice) return
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [activePractice, tick])

  return <AppShell />
}
