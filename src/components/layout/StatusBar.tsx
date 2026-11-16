import type { JSX } from 'react'
import { Loader2, Music2 } from 'lucide-react'
import { useLibraryStore } from '@/store/useLibraryStore'

export function StatusBar(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const folder = useLibraryStore((state) => state.folder)
  const scanning = useLibraryStore((state) => state.scanning)
  const appInfo = useLibraryStore((state) => state.appInfo)
  const availableCount = songs.filter((song) => !song.missing).length
  const missingCount = songs.filter((song) => song.missing).length

  return (
    <footer className="flex h-[26px] shrink-0 items-center gap-3 border-t border-line bg-ink px-3 text-[10px] text-fg-mute">
      <span className="flex items-center gap-1.5">
        {scanning ? <Loader2 size={11} className="animate-spin text-accent" /> : <Music2 size={11} />}
        {scanning ? '正在扫描…' : `${availableCount} 首曲谱`}
      </span>
      {folder && (
        <>
          <span className="h-2.5 w-px bg-line" />
          <span className="truncate-1 max-w-[46vw]" title={folder}>
            {folder}
          </span>
        </>
      )}
      <span className="ml-auto flex items-center gap-3">
        {missingCount > 0 && <span className="text-danger/80">{missingCount} 个文件缺失</span>}
        <span>Phase 1 · v0.1</span>
        {appInfo && (
          <span>
            Electron {appInfo.versions.electron} · {appInfo.platform}
          </span>
        )}
      </span>
    </footer>
  )
}
