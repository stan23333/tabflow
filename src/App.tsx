import { useEffect } from 'react'
import type { JSX } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePracticeStore } from '@/store/usePracticeStore'

export default function App(): JSX.Element {
  const bootstrap = useLibraryStore((state) => state.bootstrap)
  const bootstrapPractice = usePracticeStore((state) => state.bootstrap)
  const activePractice = usePracticeStore((state) => state.active)
  const tick = usePracticeStore((state) => state.tick)

  useEffect(() => {
    void bootstrap()
    void bootstrapPractice()
  }, [bootstrap, bootstrapPractice])

  useEffect(() => {
    if (!activePractice) return
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [activePractice, tick])

  return <AppShell />
}
