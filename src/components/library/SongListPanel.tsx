import { useEffect, useMemo, useRef, useState } from 'react'
import type { JSX, MouseEvent } from 'react'
import {
  Check,
  ChevronDown,
  FileImage,
  FileText,
  FolderOpen,
  ListChecks,
  Loader2,
  Music2,
  PencilLine,
  Search,
  Star,
  Trash2
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { filterSongs } from '@/lib/song-filter'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { Song, SongSourceType, TypeFilter } from '@/types/song'

const IS_MAC = navigator.userAgent.includes('Macintosh')

const TYPE_TABS: Array<{ key: TypeFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'chordpro', label: '曲谱' },
  { key: 'pdf', label: 'PDF' },
  { key: 'image', label: '图片' }
]

const SOURCE_ICON: Record<SongSourceType, typeof Music2> = {
  chordpro: Music2,
  pdf: FileText,
  image: FileImage
}

const SOURCE_STYLE: Record<SongSourceType, string> = {
  chordpro: 'bg-accent-soft text-accent',
  pdf: 'bg-tag-pdf-bg text-info',
  image: 'bg-tag-image-bg text-violet'
}

const FILTER_TITLE: Record<string, string> = {
  all: '全部曲谱',
  recent: '最近练习',
  favorite: '我的收藏',
  playlist: '歌单'
}

function SongRow({
  song,
  active,
  selecting,
  selected,
  onSelect,
  onToggleFavorite,
  onRename,
  onDelete
}: {
  song: Song
  active: boolean
  selecting: boolean
  selected: boolean
  onSelect: (event: MouseEvent<HTMLDivElement>) => void
  onToggleFavorite: () => void
  onRename: () => void
  onDelete: () => void
}): JSX.Element {
  const Icon = SOURCE_ICON[song.sourceType]

  return (
    <div
      data-song-id={song.id}
      role="button"
      tabIndex={0}
      aria-selected={selecting ? selected : active}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(event as unknown as MouseEvent<HTMLDivElement>)
        }
      }}
      className={cn(
        'group relative flex w-full items-start gap-2.5 rounded-lg px-2 py-2 transition-colors',
        selected && selecting ? 'bg-accent-soft/50' : active ? 'bg-panel-3' : 'hover:bg-panel-2'
      )}
    >
      {active && !selecting && (
        <span className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-accent" />
      )}

      {selecting && (
        <span
          className={cn(
            'mt-[6px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded border transition-colors',
            selected ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-panel'
          )}
        >
          {selected && <Check size={11} strokeWidth={3} />}
        </span>
      )}

      <span className={cn('mt-px grid h-[30px] w-[30px] shrink-0 place-items-center rounded-md', SOURCE_STYLE[song.sourceType])}>
        <Icon size={13} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={cn('truncate text-[13.5px] font-medium', active ? 'text-fg' : 'text-fg-dim group-hover:text-fg')}>
            {song.title}
          </span>
          {song.isSample && (
            <span className="shrink-0 rounded border border-line bg-panel px-1 py-px text-[10px] text-fg-mute">
              示例
            </span>
          )}
        </div>
        <div className="mt-[3px] flex items-center gap-1.5 text-[11.5px] text-fg-mute">
          <span className="truncate">{song.artist}</span>
          {song.key && (
            <>
              <span className="h-1 w-1 shrink-0 rounded-full bg-line-strong" />
              <span className="shrink-0 font-mono">{song.key}</span>
            </>
          )}
          {song.capo > 0 && (
            <>
              <span className="h-1 w-1 shrink-0 rounded-full bg-line-strong" />
              <span className="shrink-0">Capo {song.capo}</span>
            </>
          )}
        </div>
      </div>

      {!selecting && (
        <button
          type="button"
          aria-label="重命名曲目"
          title="重命名"
          onClick={(event) => {
            event.stopPropagation()
            onRename()
          }}
          className="mt-0.5 shrink-0 rounded p-1 text-fg-mute opacity-0 transition-opacity group-hover:opacity-100 hover:text-accent"
        >
          <PencilLine size={12} />
        </button>
      )}

      {!selecting && (
        <button
          type="button"
          aria-label="删除曲目"
          title="移到系统回收站"
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
          className="mt-0.5 shrink-0 rounded p-1 text-fg-mute opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
        >
          <Trash2 size={12} />
        </button>
      )}

      <button
        type="button"
        aria-label={song.favorite ? '取消收藏' : '收藏'}
        onClick={(event) => {
          event.stopPropagation()
          onToggleFavorite()
        }}
        className={cn(
          'mt-0.5 shrink-0 rounded p-1 transition-opacity',
          song.favorite ? 'text-accent opacity-100' : 'text-fg-mute opacity-0 group-hover:opacity-100 hover:text-accent'
        )}
      >
        <Star size={12} fill={song.favorite ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
}

export function SongListPanel(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const playlists = useLibraryStore((state) => state.playlists)
  const query = useLibraryStore((state) => state.query)
  const filter = useLibraryStore((state) => state.filter)
  const activePlaylistId = useLibraryStore((state) => state.activePlaylistId)
  const typeFilter = useLibraryStore((state) => state.typeFilter)
  const sort = useLibraryStore((state) => state.sort)
  const selectedId = useLibraryStore((state) => state.selectedId)
  const scanning = useLibraryStore((state) => state.scanning)
  const bootstrapping = useLibraryStore((state) => state.bootstrapping)
  const setQuery = useLibraryStore((state) => state.setQuery)
  const setTypeFilter = useLibraryStore((state) => state.setTypeFilter)
  const setSort = useLibraryStore((state) => state.setSort)
  const select = useLibraryStore((state) => state.select)
  const toggleFavorite = useLibraryStore((state) => state.toggleFavorite)
  const bindFolder = useLibraryStore((state) => state.bindFolder)
  const trashSongs = useLibraryStore((state) => state.trashSongs)
  const openRenameSong = useLibraryStore((state) => state.openRenameSong)

  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [searchFocused, setSearchFocused] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [lastIndex, setLastIndex] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const visibleSongs = useMemo(() => {
    const activePlaylist = playlists.find((playlist) => playlist.id === activePlaylistId)
    return filterSongs({
      songs,
      query,
      filter,
      typeFilter,
      sort,
      playlistSongIds: activePlaylist?.songIds
    })
  }, [songs, playlists, activePlaylistId, query, filter, typeFilter, sort])

  const availableSongs = useMemo(() => songs.filter((song) => !song.missing), [songs])
  const activePlaylist = playlists.find((playlist) => playlist.id === activePlaylistId)
  const title = filter === 'playlist' ? (activePlaylist?.name ?? '歌单') : FILTER_TITLE[filter]

  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = { all: availableSongs.length, chordpro: 0, pdf: 0, image: 0 }
    for (const song of availableSongs) {
      counts[song.sourceType] += 1
    }
    return counts
  }, [availableSongs])

  const exitSelection = (): void => {
    setSelecting(false)
    setSelectedIds(new Set())
    setLastIndex(null)
  }

  const handleDelete = async (ids: string[]): Promise<void> => {
    if (ids.length === 0 || deleting) return
    const targets = songs.filter((song) => ids.includes(song.id))
    if (targets.length === 0) return

    const preview = targets.slice(0, 3).map((song) => song.fileName).join('、')
    const more = targets.length > 3 ? ` 等 ${targets.length} 个文件` : ''
    const confirmed = window.confirm(
      `删除 ${targets.length} 首曲谱？\n${preview}${more}\n\n文件会移到系统回收站（可从回收站恢复），并从曲库与歌单中移除。`
    )
    if (!confirmed) return

    setDeleting(true)
    try {
      const result = await trashSongs(ids)
      if (result.removed > 0) {
        exitSelection()
      }
    } finally {
      setDeleting(false)
    }
  }

  const handleRowSelect = (song: Song, index: number, event: MouseEvent<HTMLDivElement>): void => {
    if (!selecting) {
      select(song.id)
      return
    }

    setSelectedIds((current) => {
      const next = new Set(current)
      if (event.shiftKey && lastIndex !== null) {
        const start = Math.min(lastIndex, index)
        const end = Math.max(lastIndex, index)
        for (let cursor = start; cursor <= end; cursor += 1) {
          const item = visibleSongs[cursor]
          if (item) next.add(item.id)
        }
        return next
      }
      if (next.has(song.id)) next.delete(song.id)
      else next.add(song.id)
      return next
    })
    setLastIndex(index)
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }

      if (event.key === 'Escape') {
        if (selecting) {
          exitSelection()
          return
        }
        if (query) setQuery('')
        searchRef.current?.blur()
        return
      }

      if (typing) return

      if (selecting && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        setSelectedIds(new Set(visibleSongs.map((song) => song.id)))
        return
      }

      if (selecting && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault()
        void handleDelete(Array.from(selectedIds))
        return
      }

      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if (visibleSongs.length === 0) return

      event.preventDefault()
      const currentIndex = visibleSongs.findIndex((song) => song.id === selectedId)
      const step = event.key === 'ArrowDown' ? 1 : -1
      const nextIndex = currentIndex < 0 ? 0 : Math.min(Math.max(currentIndex + step, 0), visibleSongs.length - 1)
      const next = visibleSongs[nextIndex]
      if (next) select(next.id)
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [query, selectedId, setQuery, select, visibleSongs, selecting, selectedIds, handleDelete, exitSelection])

  useEffect(() => {
    if (!selectedId) return
    const node = listRef.current?.querySelector<HTMLElement>(`[data-song-id="${selectedId}"]`)
    node?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  const loading = bootstrapping || (scanning && songs.length === 0)
  const showEmpty = !loading && availableSongs.length === 0

  return (
    <section className="flex w-[372px] shrink-0 flex-col border-r border-line bg-panel">
      <div className="shrink-0 border-b border-line px-3.5 pb-3 pt-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-fg">{title}</h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] tabular-nums text-fg-mute">
              {selecting && selectedIds.size > 0
                ? `已选 ${selectedIds.size}`
                : `${visibleSongs.length} / ${availableSongs.length}`}
            </span>
            <button
              type="button"
              onClick={() => (selecting ? exitSelection() : setSelecting(true))}
              className={cn(
                'flex items-center gap-1 rounded-md border px-1.5 py-[3px] text-[11px] transition-colors',
                selecting
                  ? 'border-accent/35 bg-accent-soft/60 text-accent'
                  : 'border-line bg-panel-2 text-fg-mute hover:text-fg'
              )}
            >
              <ListChecks size={11} />
              {selecting ? '完成' : '选择'}
            </button>
          </div>
        </div>

        <div className="relative mt-2.5">
          <Search
            size={13}
            className={cn(
              'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 transition-colors',
              searchFocused ? 'text-accent' : 'text-fg-mute'
            )}
          />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="搜索曲名、歌手、调性或标签"
            spellCheck={false}
            className="w-full rounded-lg border border-line bg-panel-2 py-2 pl-8 pr-[52px] text-[13px] text-fg placeholder:text-fg-mute focus:border-line-strong focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line bg-panel px-1 py-px font-mono text-[10px] text-fg-mute">
            {IS_MAC ? '⌘K' : 'Ctrl K'}
          </kbd>
        </div>

        <div className="mt-2.5 flex items-center gap-0.5">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={cn(
                'rounded-md px-2 py-[3px] text-[12px] transition-colors',
                typeFilter === tab.key
                  ? 'bg-panel-3 text-fg'
                  : 'text-fg-mute hover:bg-panel-2 hover:text-fg-dim'
              )}
            >
              {tab.label}
              <span className="ml-1 tabular-nums text-fg-mute">{typeCounts[tab.key]}</span>
            </button>
          ))}

          {filter === 'playlist' ? (
            <span className="ml-auto text-[11px] text-fg-mute">歌单顺序</span>
          ) : (
            <label className="ml-auto flex items-center gap-0.5 text-[11px] text-fg-mute">
              <ChevronDown size={11} />
              <select
                value={sort}
                onChange={(event) =>
                  setSort(
                    event.target.value === 'updated'
                      ? 'updated'
                      : event.target.value === 'recent'
                        ? 'recent'
                        : 'title'
                  )
                }
                className="appearance-none bg-transparent pr-0.5 text-[11px] text-fg-dim focus:outline-none"
              >
                <option value="title">按标题</option>
                <option value="updated">按更新</option>
                <option value="recent">按练习</option>
              </select>
            </label>
          )}
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {loading && (
          <div className="space-y-1.5 px-1 py-1">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex animate-pulse items-center gap-2.5 rounded-lg px-1 py-2">
                <div className="h-[30px] w-[30px] rounded-md bg-panel-3" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-2.5 w-2/3 rounded bg-panel-3" />
                  <div className="h-2 w-1/3 rounded bg-panel-2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {showEmpty && (
          <div className="mt-10 flex flex-col items-center gap-3 px-6 text-center">
            <div className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-panel-2 text-fg-mute">
              <FolderOpen size={18} />
            </div>
            <div className="space-y-1">
              <p className="text-[13px] text-fg-dim">这个曲库里还没有曲谱</p>
              <p className="text-[11.5px] leading-relaxed text-fg-mute">
                支持 .pro / .cho / .chordpro 文本谱，以及 PDF 与图片谱
              </p>
            </div>
            <button
              type="button"
              onClick={() => void bindFolder()}
              className="rounded-lg border border-accent/30 bg-accent-soft/70 px-3 py-1.5 text-[12px] text-accent hover:bg-accent-soft"
            >
              绑定曲谱文件夹
            </button>
          </div>
        )}

        {!loading && availableSongs.length > 0 && visibleSongs.length === 0 && (
          <div className="mt-12 space-y-1 px-6 text-center">
            <p className="text-[13px] text-fg-dim">
              {filter === 'playlist'
                ? '这个歌单还没有曲目'
                : filter === 'recent'
                  ? '还没有练习记录'
                  : '没有匹配的曲目'}
            </p>
            <p className="text-[11.5px] leading-relaxed text-fg-mute">
              {filter === 'playlist'
                ? '在曲目详情点「加入歌单」，或从歌单管理里添加'
                : filter === 'recent'
                  ? '打开任意曲目后会自动记录练习时间'
                  : '换个关键词，或清空筛选条件'}
            </p>
          </div>
        )}

        {!loading &&
          visibleSongs.map((song, index) => (
            <SongRow
              key={song.id}
              song={song}
              active={song.id === selectedId}
              selecting={selecting}
              selected={selectedIds.has(song.id)}
              onSelect={(event) => handleRowSelect(song, index, event)}
              onToggleFavorite={() => toggleFavorite(song.id)}
              onRename={() => openRenameSong(song.id)}
              onDelete={() => void handleDelete([song.id])}
            />
          ))}
      </div>

      <div className="flex h-10 shrink-0 items-center gap-2 border-t border-line px-3 text-[11px] text-fg-mute">
        {selecting ? (
          <>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set(visibleSongs.map((song) => song.id)))}
              className="rounded border border-line bg-panel-2 px-1.5 py-1 text-[11px] text-fg-dim transition-colors hover:text-fg"
            >
              全选
            </button>
            <span className="tabular-nums">{selectedIds.size} 首</span>

            <button
              type="button"
              onClick={() => void handleDelete(Array.from(selectedIds))}
              disabled={selectedIds.size === 0 || deleting}
              className="ml-auto flex items-center gap-1 rounded-md border border-danger/30 bg-danger/10 px-2 py-1 text-[11.5px] text-danger transition-colors hover:bg-danger/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {deleting ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
              删除
            </button>
            <button
              type="button"
              onClick={exitSelection}
              className="rounded border border-line bg-panel-2 px-2 py-1 text-[11px] text-fg-dim transition-colors hover:text-fg"
            >
              取消
            </button>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1">
              {scanning ? (
                <>
                  <Loader2 size={10} className="animate-spin" />
                  正在扫描
                </>
              ) : (
                <>↑ ↓ 切换曲目 · {IS_MAC ? '⌘' : 'Ctrl'}K 搜索</>
              )}
            </span>
            <span className="ml-auto">本地索引</span>
          </>
        )}
      </div>
    </section>
  )
}
