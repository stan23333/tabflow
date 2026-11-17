import type { JSX } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { ChordProStudio } from '@/components/chordpro/ChordProStudio'
import { NewSongModal } from '@/components/chordpro/NewSongModal'
import { ImageToPdfStudio } from '@/components/img2pdf/ImageToPdfStudio'
import { LibraryFoldersModal } from '@/components/library/LibraryFoldersModal'
import { RenameSongModal } from '@/components/library/RenameSongModal'
import { SetlistModal } from '@/components/library/SetlistModal'
import { SongMetadataDrawer } from '@/components/library/SongMetadataDrawer'
import { SongListPanel } from '@/components/library/SongListPanel'
import { Sidebar } from '@/components/layout/Sidebar'
import { StatusBar } from '@/components/layout/StatusBar'
import { TitleBar } from '@/components/layout/TitleBar'
import { WorkspacePane } from '@/components/viewer/WorkspacePane'
import { useLibraryStore } from '@/store/useLibraryStore'

export function AppShell(): JSX.Element {
  const error = useLibraryStore((state) => state.error)
  const clearError = useLibraryStore((state) => state.clearError)
  const view = useLibraryStore((state) => state.view)

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-ink text-fg">
      <TitleBar />

      {error && (
        <div className="flex shrink-0 items-center gap-2 border-b border-danger/25 bg-danger/10 px-4 py-1.5 text-[12px] text-danger">
          <TriangleAlert size={12} className="shrink-0" />
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="关闭错误提示"
            className="ml-auto rounded p-0.5 text-danger/80 hover:bg-danger/15 hover:text-danger"
          >
            <X size={12} />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <Sidebar />
        {view === 'studio' ? (
          <div className="min-w-0 flex-1">
            <ChordProStudio />
          </div>
        ) : view === 'img2pdf' ? (
          <div className="min-w-0 flex-1">
            <ImageToPdfStudio />
          </div>
        ) : (
          <>
            <SongListPanel />
            <main className="relative min-w-0 flex-1 bg-ink">
              <WorkspacePane />
            </main>
          </>
        )}
      </div>

      <StatusBar />

      <SongMetadataDrawer />
      <SetlistModal />
      <NewSongModal />
      <LibraryFoldersModal />
      <RenameSongModal />
    </div>
  )
}
