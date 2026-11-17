import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, GripVertical, Loader2, Plus, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { Playlist, Song } from '@/types/song'

function SortableSongRow({
  song,
  songId,
  index,
  onRemove
}: {
  song: Song | undefined
  songId: string
  index: number
  onRemove: () => void
}): JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: songId
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-lg border border-line bg-panel-2 px-2 py-1.5',
        isDragging && 'z-10 border-accent/40 opacity-70'
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="拖拽排序"
        className="cursor-grab touch-none rounded p-0.5 text-fg-mute hover:bg-panel-3 hover:text-fg active:cursor-grabbing"
      >
        <GripVertical size={13} />
      </button>

      <span className="w-5 shrink-0 text-center text-[11px] tabular-nums text-fg-mute">{index + 1}</span>

      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-[13px]', song ? 'text-fg' : 'text-fg-mute')}>
          {song?.title ?? '文件缺失'}
        </p>
        <p className="truncate text-[11px] text-fg-mute">
          {song ? `${song.artist}${song.key ? ` · ${song.key}` : ''}` : songId}
        </p>
      </div>

      <button
        type="button"
        aria-label="从歌单移除"
        onClick={onRemove}
        className="rounded p-1 text-fg-mute transition-colors hover:bg-panel-3 hover:text-danger"
      >
        <X size={12} />
      </button>
    </div>
  )
}

export function SetlistModal(): JSX.Element | null {
  const setlist = useLibraryStore((state) => state.setlist)
  const songs = useLibraryStore((state) => state.songs)
  const playlists = useLibraryStore((state) => state.playlists)
  const closeSetlist = useLibraryStore((state) => state.closeSetlist)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)
  const renamePlaylist = useLibraryStore((state) => state.renamePlaylist)
  const deletePlaylist = useLibraryStore((state) => state.deletePlaylist)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)
  const reorderPlaylist = useLibraryStore((state) => state.reorderPlaylist)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [deleteArmed, setDeleteArmed] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 }
    })
  )

  useEffect(() => {
    if (!setlist) return
    setSelectedId(useLibraryStore.getState().playlists[0]?.id ?? null)
    setNewName('')
    setRenaming(false)
    setDeleteArmed(false)
  }, [setlist])

  useEffect(() => {
    if (!setlist) return
    if (selectedId && playlists.some((playlist) => playlist.id === selectedId)) return
    setSelectedId(playlists[0]?.id ?? null)
  }, [setlist, playlists, selectedId])

  useEffect(() => {
    if (!setlist) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeSetlist()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setlist, closeSetlist])

  if (!setlist) return null

  const songById = new Map(songs.map((song) => [song.id, song]))
  const selectedPlaylist = playlists.find((playlist) => playlist.id === selectedId) ?? null
  const targetSong = setlist.songId ? songById.get(setlist.songId) : undefined
  const addMode = setlist.mode === 'add'

  const handleCreate = async (): Promise<void> => {
    if (!newName.trim() || creating) return
    setCreating(true)
    const playlist = await createPlaylist(newName)
    setCreating(false)
    if (!playlist) return
    setNewName('')
    if (!addMode) setSelectedId(playlist.id)
  }

  const handleRename = async (): Promise<void> => {
    if (!selectedPlaylist || !renameValue.trim()) return
    const renamed = await renamePlaylist(selectedPlaylist.id, renameValue)
    if (renamed) setRenaming(false)
  }

  const handleDelete = async (): Promise<void> => {
    if (!selectedPlaylist) return
    if (!deleteArmed) {
      setDeleteArmed(true)
      return
    }
    const removed = await deletePlaylist(selectedPlaylist.id)
    if (removed) setDeleteArmed(false)
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    if (!selectedPlaylist) return
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = selectedPlaylist.songIds.indexOf(String(active.id))
    const newIndex = selectedPlaylist.songIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return

    void reorderPlaylist(selectedPlaylist.id, arrayMove(selectedPlaylist.songIds, oldIndex, newIndex))
  }

  const renderCreateRow = (): JSX.Element => (
    <div className="flex items-center gap-1.5">
      <input
        value={newName}
        onChange={(event) => setNewName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void handleCreate()
        }}
        placeholder="新歌单名称"
        maxLength={60}
        spellCheck={false}
        className="min-w-0 flex-1 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[12.5px] text-fg placeholder:text-fg-mute focus:border-line-strong focus:outline-none"
      />
      <button
        type="button"
        onClick={() => void handleCreate()}
        disabled={!newName.trim() || creating}
        aria-label="创建歌单"
        className="grid h-[30px] w-[30px] place-items-center rounded-lg border border-accent/30 bg-accent-soft/70 text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
      >
        {creating ? <Loader2 size={12} className="animate-spin" /> : <Plus size={13} />}
      </button>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭歌单面板"
        onClick={closeSetlist}
        className="absolute inset-0 cursor-default bg-black/55"
      />

      {addMode ? (
        <div className="relative flex w-[440px] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
          <header className="flex items-start gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">加入歌单</p>
              <h2 className="mt-1 truncate text-[16px] font-semibold text-fg">
                {targetSong?.title ?? '曲目'}
              </h2>
            </div>
            <button
              type="button"
              aria-label="关闭"
              onClick={closeSetlist}
              className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
            >
              <X size={14} />
            </button>
          </header>

          <div className="max-h-[60vh] space-y-1 overflow-y-auto px-4 py-3">
            {playlists.length === 0 && (
              <p className="rounded-lg border border-dashed border-line-strong/70 px-3 py-2.5 text-[12px] text-fg-mute">
                还没有歌单，先在下面建一个。
              </p>
            )}

            {playlists.map((playlist) => {
              const included = setlist.songId ? playlist.songIds.includes(setlist.songId) : false
              return (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => {
                    if (!setlist.songId) return
                    if (included) {
                      void removeSongFromPlaylist(playlist.id, setlist.songId)
                    } else {
                      void addSongToPlaylist(playlist.id, setlist.songId)
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-panel-2"
                >
                  <span
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded border',
                      included
                        ? 'border-accent/50 bg-accent/20 text-accent'
                        : 'border-line-strong text-transparent'
                    )}
                  >
                    <Check size={11} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-fg">{playlist.name}</span>
                    <span className="block text-[11px] text-fg-mute">{playlist.songIds.length} 首</span>
                  </span>
                  <span className="text-[11px] text-fg-mute">{included ? '已加入' : '加入'}</span>
                </button>
              )
            })}
          </div>

          <div className="border-t border-line px-4 py-3">{renderCreateRow()}</div>
        </div>
      ) : (
        <div className="relative flex h-[600px] w-[800px] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
          <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
            <div className="flex-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">歌单</p>
              <h2 className="mt-0.5 text-[16px] font-semibold text-fg">管理与排序</h2>
            </div>
            <button
              type="button"
              aria-label="关闭"
              onClick={closeSetlist}
              className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
            >
              <X size={14} />
            </button>
          </header>

          <div className="flex min-h-0 flex-1">
            <div className="flex w-[250px] shrink-0 flex-col border-r border-line">
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
                {playlists.map((playlist: Playlist) => (
                  <button
                    key={playlist.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(playlist.id)
                      setRenaming(false)
                      setDeleteArmed(false)
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
                      playlist.id === selectedId
                        ? 'bg-panel-3 text-fg'
                        : 'text-fg-dim hover:bg-panel-2 hover:text-fg'
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{playlist.name}</span>
                    <span className="text-[11px] tabular-nums text-fg-mute">{playlist.songIds.length}</span>
                  </button>
                ))}

                {playlists.length === 0 && (
                  <p className="px-2 py-3 text-[11.5px] leading-relaxed text-fg-mute">
                    还没有歌单。先创建一个，再从曲目详情里加入。
                  </p>
                )}
              </div>
              <div className="mt-auto border-t border-line px-3 py-3">{renderCreateRow()}</div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              {selectedPlaylist ? (
                <>
                  <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                    {renaming ? (
                      <input
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') void handleRename()
                          if (event.key === 'Escape') setRenaming(false)
                        }}
                        maxLength={60}
                        autoFocus
                        className="min-w-0 flex-1 rounded-lg border border-line bg-panel-2 px-2 py-1 text-[13px] text-fg focus:border-line-strong focus:outline-none"
                      />
                    ) : (
                      <h3 className="min-w-0 flex-1 truncate text-[14px] font-medium text-fg">
                        {selectedPlaylist.name}
                        <span className="ml-2 text-[11px] font-normal text-fg-mute">
                          {selectedPlaylist.songIds.length} 首
                        </span>
                      </h3>
                    )}

                    {renaming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleRename()}
                          className="rounded-lg border border-accent/30 bg-accent-soft/70 px-2 py-1 text-[12px] text-accent"
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenaming(false)}
                          className="rounded-lg border border-line px-2 py-1 text-[12px] text-fg-dim"
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameValue(selectedPlaylist.name)
                            setRenaming(true)
                            setDeleteArmed(false)
                          }}
                          className="rounded-lg border border-line bg-panel-2 px-2 py-1 text-[12px] text-fg-dim hover:border-line-strong hover:text-fg"
                        >
                          重命名
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete()}
                          className={cn(
                            'rounded-lg border px-2 py-1 text-[12px] transition-colors',
                            deleteArmed
                              ? 'border-danger/40 bg-danger/15 text-danger'
                              : 'border-line bg-panel-2 text-fg-dim hover:border-danger/30 hover:text-danger'
                          )}
                        >
                          {deleteArmed ? '确认删除' : '删除'}
                        </button>
                      </>
                    )}
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
                    {selectedPlaylist.songIds.length === 0 ? (
                      <div className="mt-10 px-6 text-center">
                        <p className="text-[13px] text-fg-dim">歌单还是空的</p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-fg-mute">
                          在曲目详情点「加入歌单」，或回到列表把曲子加进来。
                        </p>
                      </div>
                    ) : (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                      >
                        <SortableContext
                          items={selectedPlaylist.songIds}
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="space-y-1.5">
                            {selectedPlaylist.songIds.map((songId, index) => (
                              <SortableSongRow
                                key={songId}
                                songId={songId}
                                song={songById.get(songId)}
                                index={index}
                                onRemove={() => void removeSongFromPlaylist(selectedPlaylist.id, songId)}
                              />
                            ))}
                          </div>
                        </SortableContext>
                      </DndContext>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center px-6 text-center">
                  <p className="text-[12.5px] text-fg-mute">选择左侧歌单，或新建一个。</p>
                </div>
              )}
            </div>
          </div>

          <footer className="flex h-9 items-center justify-between border-t border-line px-4 text-[11px] text-fg-mute">
            <span className="flex items-center gap-1.5">
              <GripVertical size={11} />
              拖拽左侧手柄调整顺序，自动保存
            </span>
            <span className="flex items-center gap-1">
              <Trash2 size={10} />
              删除歌单不会删除曲谱文件
            </span>
          </footer>
        </div>
      )}
    </div>
  )
}
