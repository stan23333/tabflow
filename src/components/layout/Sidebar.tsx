import type { JSX } from 'react'
import {
  Clock3,
  FolderOpen,
  Images,
  Library,
  ListMusic,
  Loader2,
  PenLine,
  Plus,
  RefreshCw,
  Star
} from 'lucide-react'
import { PracticeHeatmap } from '@/components/practice/PracticeHeatmap'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { LibraryFilter } from '@/types/song'

interface NavItemProps {
  icon: typeof Library
  label: string
  count: number
  active: boolean
  onClick: () => void
}

function NavItem({ icon: Icon, label, count, active, onClick }: NavItemProps): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-[12px] transition-colors',
        active ? 'bg-panel-3 text-fg' : 'text-fg-dim hover:bg-panel-2 hover:text-fg'
      )}
    >
      <Icon size={14} className={active ? 'text-accent' : 'text-fg-mute group-hover:text-fg-dim'} />
      <span className="flex-1 text-left">{label}</span>
      <span className="text-[10px] tabular-nums text-fg-mute">{count}</span>
    </button>
  )
}

const NAV_ITEMS: Array<{ key: LibraryFilter; label: string; icon: typeof Library }> = [
  { key: 'all', label: '全部曲谱', icon: Library },
  { key: 'recent', label: '最近练习', icon: Clock3 },
  { key: 'favorite', label: '收藏', icon: Star }
]

export function Sidebar(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const playlists = useLibraryStore((state) => state.playlists)
  const filter = useLibraryStore((state) => state.filter)
  const activePlaylistId = useLibraryStore((state) => state.activePlaylistId)
  const view = useLibraryStore((state) => state.view)
  const openStudio = useLibraryStore((state) => state.openStudio)
  const openNewSong = useLibraryStore((state) => state.openNewSong)
  const openImg2Pdf = useLibraryStore((state) => state.openImg2Pdf)
  const setFilter = useLibraryStore((state) => state.setFilter)
  const openPlaylist = useLibraryStore((state) => state.openPlaylist)
  const openSetlist = useLibraryStore((state) => state.openSetlist)
  const folder = useLibraryStore((state) => state.folder)
  const scanning = useLibraryStore((state) => state.scanning)
  const roots = useLibraryStore((state) => state.roots)
  const openFolders = useLibraryStore((state) => state.openFolders)
  const refresh = useLibraryStore((state) => state.refresh)

  const songById = new Map(songs.map((song) => [song.id, song]))
  const favoriteCount = songs.filter((song) => song.favorite && !song.missing).length
  const recentCount = songs.filter((song) => song.lastOpenedAt && !song.missing).length

  const countFor = (key: LibraryFilter): number => {
    if (key === 'favorite') return favoriteCount
    if (key === 'recent') return recentCount
    return songs.filter((song) => !song.missing).length
  }

  return (
    <aside className="flex w-[232px] shrink-0 flex-col border-r border-line bg-panel">
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-3.5">
        <p className="px-2 pb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-fg-mute">曲库</p>
        <nav className="space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.key}
              icon={item.icon}
              label={item.label}
              count={countFor(item.key)}
              active={view === 'library' && filter === item.key}
              onClick={() => setFilter(item.key)}
            />
          ))}
        </nav>

        <button
          type="button"
          onClick={() => openStudio()}
          className={cn(
            'mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-[12px] transition-colors',
            view === 'studio'
              ? 'bg-panel-3 text-fg'
              : 'text-fg-dim hover:bg-panel-2 hover:text-fg'
          )}
        >
          <PenLine
            size={14}
            className={view === 'studio' ? 'text-accent' : 'text-fg-mute'}
          />
          <span className="flex-1 text-left">ChordPro 工坊</span>
          <span className="rounded border border-line px-1 py-px text-[9px] text-fg-mute">编辑</span>
        </button>

        <button
          type="button"
          onClick={openNewSong}
          className="flex w-full items-center gap-2 rounded-lg py-[6px] pl-8 pr-2.5 text-[11.5px] text-fg-mute transition-colors hover:bg-panel-2 hover:text-accent"
        >
          <Plus size={12} />
          <span className="flex-1 text-left">新建曲谱</span>
        </button>

        <button
          type="button"
          onClick={() => openImg2Pdf()}
          className={cn(
            'flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-[12px] transition-colors',
            view === 'img2pdf'
              ? 'bg-panel-3 text-fg'
              : 'text-fg-dim hover:bg-panel-2 hover:text-fg'
          )}
        >
          <Images
            size={14}
            className={view === 'img2pdf' ? 'text-accent' : 'text-fg-mute'}
          />
          <span className="flex-1 text-left">图片拼谱</span>
          <span className="rounded border border-line px-1 py-px text-[9px] text-fg-mute">合成</span>
        </button>

        <div className="mt-5 flex items-center justify-between px-2 pb-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-fg-mute">歌单</p>
          <button
            type="button"
            aria-label="新建歌单"
            onClick={() => openSetlist({ mode: 'manage' })}
            className="rounded p-0.5 text-fg-mute transition-colors hover:bg-panel-2 hover:text-accent"
          >
            <Plus size={13} />
          </button>
        </div>

        {playlists.length === 0 ? (
          <button
            type="button"
            onClick={() => openSetlist({ mode: 'manage' })}
            className="w-full rounded-lg border border-dashed border-line-strong/70 bg-panel-2/40 px-2.5 py-2.5 text-left transition-colors hover:border-accent/30 hover:bg-panel-2"
          >
            <span className="flex items-center gap-1.5 text-[11px] text-fg-dim">
              <ListMusic size={12} className="text-fg-mute" />
              还没有歌单
            </span>
            <span className="mt-1 block text-[10px] text-fg-mute">点击新建，把常弹的曲子收在一起</span>
          </button>
        ) : (
          <div className="space-y-0.5">
            {playlists.map((playlist) => {
              const count = playlist.songIds.filter((songId) => {
                const song = songById.get(songId)
                return song && !song.missing
              }).length
              const active = filter === 'playlist' && activePlaylistId === playlist.id

              return (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className={cn(
                    'group flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-[12px] transition-colors',
                    active ? 'bg-panel-3 text-fg' : 'text-fg-dim hover:bg-panel-2 hover:text-fg'
                  )}
                >
                  <ListMusic
                    size={14}
                    className={active ? 'text-accent' : 'text-fg-mute group-hover:text-fg-dim'}
                  />
                  <span className="flex-1 truncate text-left">{playlist.name}</span>
                  <span className="text-[10px] tabular-nums text-fg-mute">{count}</span>
                </button>
              )
            })}
          </div>
        )}

        <PracticeHeatmap />
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <button
          type="button"
          onClick={openFolders}
          disabled={scanning}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/70 px-2 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-60"
        >
          {scanning ? <Loader2 size={13} className="animate-spin" /> : <FolderOpen size={13} />}
          {scanning ? '扫描中…' : '曲库文件夹'}
          {roots.length > 0 && !scanning && (
            <span className="rounded border border-accent/25 px-1 text-[9.5px] text-accent/80">
              {roots.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={!folder || scanning}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={12} className={scanning ? 'animate-spin' : undefined} />
          重新扫描全部
        </button>

        <p className="truncate-1 px-0.5 text-[10px] leading-relaxed text-fg-mute" title={folder ?? undefined}>
          {folder ?? '还没有绑定曲库目录'}
        </p>
      </div>
    </aside>
  )
}
