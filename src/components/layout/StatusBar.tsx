import type { JSX } from 'react'
import { Loader2, Music2, Square } from 'lucide-react'
import { formatClock } from '@/lib/practice-format'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePracticeStore } from '@/store/usePracticeStore'

export function StatusBar(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const folder = useLibraryStore((state) => state.folder)
  const roots = useLibraryStore((state) => state.roots)
  const scanning = useLibraryStore((state) => state.scanning)
  const appInfo = useLibraryStore((state) => state.appInfo)
  const activePractice = usePracticeStore((state) => state.active)
  const practiceNow = usePracticeStore((state) => state.now)
  const stopPractice = usePracticeStore((state) => state.stop)
  const availableCount = songs.filter((song) => !song.missing).length
  const missingCount = songs.filter((song) => song.missing).length
  const practiceSeconds = activePractice
    ? Math.max(0, Math.floor((practiceNow - activePractice.startedAt) / 1000))
    : 0

  return (
    <footer className="flex h-[28px] shrink-0 items-center gap-3 border-t border-line bg-ink px-3 text-[11px] text-fg-mute">
      {activePractice ? (
        <button
          type="button"
          onClick={() => void stopPractice()}
          title="结束练习"
          className="flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-accent transition-colors hover:bg-accent-soft/40"
        >
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-accent" />
          <span className="shrink-0 tabular-nums">练习中 {formatClock(practiceSeconds)}</span>
          <span className="truncate text-fg-dim" style={{ maxWidth: 180 }}>
            {activePractice.songTitle}
          </span>
          <Square size={9} fill="currentColor" />
        </button>
      ) : (
        <span className="flex items-center gap-1.5">
          {scanning ? <Loader2 size={11} className="animate-spin text-accent" /> : <Music2 size={11} />}
          {scanning ? '正在扫描…' : `${availableCount} 首曲谱`}
        </span>
      )}
      {folder && (
        <>
          <span className="h-2.5 w-px bg-line" />
          <span className="truncate-1 max-w-[46vw]" title={folder}>
            {folder}
          </span>
          {roots.length > 1 && <span className="shrink-0">{roots.length} 个目录</span>}
        </>
      )}
      <span className="ml-auto flex items-center gap-3">
        {missingCount > 0 && <span className="text-danger/80">{missingCount} 个文件缺失</span>}
        <span>v{appInfo?.appVersion ?? '1.0.0'}</span>
        {appInfo && (
          <span>
            Electron {appInfo.versions.electron} · {appInfo.platform}
          </span>
        )}
      </span>
    </footer>
  )
}
