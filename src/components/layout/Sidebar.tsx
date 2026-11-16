import type { JSX } from 'react'
import {
  Clock3,
  FolderOpen,
  Library,
  ListMusic,
  Loader2,
  RefreshCw,
  Star
} from 'lucide-react'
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
  { key: 'recent', label: '最近更新', icon: Clock3 },
  { key: 'favorite', label: '收藏', icon: Star }
]

export function Sidebar(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const filter = useLibraryStore((state) => state.filter)
  const setFilter = useLibraryStore((state) => state.setFilter)
  const folder = useLibraryStore((state) => state.folder)
  const scanning = useLibraryStore((state) => state.scanning)
  const bindFolder = useLibraryStore((state) => state.bindFolder)
  const refresh = useLibraryStore((state) => state.refresh)

  const favoriteCount = songs.filter((song) => song.favorite).length

  const countFor = (key: LibraryFilter): number => {
    if (key === 'favorite') return favoriteCount
    return songs.length
  }

  return (
    <aside className="flex w-[232px] shrink-0 flex-col border-r border-line bg-panel">
      <div className="px-3 pt-3.5">
        <p className="px-2 pb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-fg-mute">曲库</p>
        <nav className="space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.key}
              icon={item.icon}
              label={item.label}
              count={countFor(item.key)}
              active={filter === item.key}
              onClick={() => setFilter(item.key)}
            />
          ))}
        </nav>

        <p className="mt-5 px-2 pb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-fg-mute">歌单</p>
        <div className="rounded-lg border border-dashed border-line-strong/70 bg-panel-2/40 px-2.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-dim">
            <ListMusic size={12} className="text-fg-mute" />
            暂无歌单
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-fg-mute">
            歌单管理与拖拽排序将在 Phase 1 接入
          </p>
        </div>
      </div>

      <div className="mt-auto space-y-2 border-t border-line p-3">
        <button
          type="button"
          onClick={() => void bindFolder()}
          disabled={scanning}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/70 px-2 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-60"
        >
          {scanning ? <Loader2 size={13} className="animate-spin" /> : <FolderOpen size={13} />}
          {scanning ? '扫描中…' : '绑定曲谱文件夹'}
        </button>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={!folder || scanning}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={12} className={scanning ? 'animate-spin' : undefined} />
          重新扫描当前曲库
        </button>

        <p className="truncate-1 px-0.5 text-[10px] leading-relaxed text-fg-mute" title={folder ?? undefined}>
          {folder ?? '还没有绑定曲库目录'}
        </p>
      </div>
    </aside>
  )
}
