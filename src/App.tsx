import { useEffect } from 'react'
import type { JSX } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { useLibraryStore } from '@/store/useLibraryStore'

export default function App(): JSX.Element {
  const bootstrap = useLibraryStore((state) => state.bootstrap)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  return <AppShell />
}
