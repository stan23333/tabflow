import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import { Check, FolderOpen, FolderPlus, Loader2, PencilLine, RefreshCw, Trash2, X } from 'lucide-react'
import { baseName, formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { LibraryRoot } from '@/types/song'

function isUnder(filePath: string, rootPath: string): boolean {
  const file = filePath.replace(/\\/g, '/').toLowerCase()
  const root = rootPath.replace(/\\/g, '/').toLowerCase()
  return file === root || file.startsWith(root.endsWith('/') ? root : `${root}/`)
}

export function LibraryFoldersModal(): JSX.Element | null {
  const open = useLibraryStore((state) => state.foldersOpen)
  const closeFolders = useLibraryStore((state) => state.closeFolders)
  const roots = useLibraryStore((state) => state.roots)
  const songs = useLibraryStore((state) => state.songs)
  const scanning = useLibraryStore((state) => state.scanning)
  const bindFolder = useLibraryStore((state) => state.bindFolder)
  const removeRoot = useLibraryStore((state) => state.removeRoot)
  const rescanRoot = useLibraryStore((state) => state.rescanRoot)
  const renameRoot = useLibraryStore((state) => state.renameRoot)

  const [busyId, setBusyId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')

  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !scanning) closeFolders()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, scanning, closeFolders])

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const root of roots) {
      map.set(root.id, songs.filter((song) => !song.missing && isUnder(song.filePath, root.path)).length)
    }
    return map
  }, [roots, songs])

  if (!open) return null

  const handleRemove = async (root: LibraryRoot): Promise<void> => {
    const confirmed = window.confirm(
      `解绑「${baseName(root.path)}」？\n只会从曲库移除，不会删除磁盘上的文件。`
    )
    if (!confirmed) return
    setBusyId(root.id)
    try {
      await removeRoot(root.id)
    } finally {
      setBusyId(null)
    }
  }

  const handleRescan = async (root: LibraryRoot): Promise<void> => {
    setBusyId(root.id)
    try {
      await rescanRoot(root.id)
    } finally {
      setBusyId(null)
    }
  }

  const startRename = (root: LibraryRoot): void => {
    setEditingId(root.id)
    setDraftName(baseName(root.path))
  }

  const submitRename = async (root: LibraryRoot): Promise<void> => {
    const name = draftName.trim()
    if (!name || name === baseName(root.path)) {
      setEditingId(null)
      return
    }
    const confirmed = window.confirm(
      `将「${baseName(root.path)}」重命名为「${name}」？\n会同步更新曲库路径，不会移动文件内容。`
    )
    if (!confirmed) return

    setBusyId(root.id)
    try {
      const ok = await renameRoot(root.id, name)
      if (ok) setEditingId(null)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭曲库文件夹"
        onClick={() => {
          if (!scanning) closeFolders()
        }}
        className="absolute inset-0 cursor-default bg-black/55"
      />

      <div className="relative w-[580px] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent-soft/60 text-accent">
            <FolderOpen size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">曲库</p>
            <h2 className="mt-0.5 text-[16px] font-semibold text-fg">文件夹</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-fg-mute">
              可以添加多个目录；移除只解绑索引，不会删除磁盘文件。
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={closeFolders}
            disabled={scanning}
            className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg disabled:opacity-40"
          >
            <X size={14} />
          </button>
        </header>

        <div className="max-h-[56vh] space-y-2 overflow-y-auto px-4 py-3">
          {roots.length === 0 && (
            <div className="rounded-xl border border-dashed border-line-strong/60 px-4 py-6 text-center">
              <p className="text-[12.5px] text-fg-dim">还没有添加曲谱目录</p>
              <p className="mt-1 text-[11px] text-fg-mute">添加后会扫描目录里已有的曲谱文件。</p>
            </div>
          )}

          {roots.map((root) => {
            const busy = busyId === root.id
            return (
              <div key={root.id} className="rounded-xl border border-line bg-panel-2/50 px-3 py-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-panel text-fg-mute">
                    {busy ? <Loader2 size={12} className="animate-spin text-accent" /> : <FolderOpen size={12} />}
                  </span>

                  <div className="min-w-0 flex-1">
                    {editingId === root.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          autoFocus
                          value={draftName}
                          onChange={(event) => setDraftName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') void submitRename(root)
                            if (event.key === 'Escape') setEditingId(null)
                          }}
                          className="min-w-0 flex-1 rounded-md border border-accent/40 bg-panel px-2 py-1 text-[13px] text-fg outline-none"
                        />
                        <button
                          type="button"
                          aria-label="保存目录名"
                          title="保存"
                          onClick={() => void submitRename(root)}
                          disabled={busyId !== null}
                          className="grid h-6 w-6 place-items-center rounded-md border border-accent/35 bg-accent-soft/60 text-accent disabled:opacity-40"
                        >
                          <Check size={11} />
                        </button>
                        <button
                          type="button"
                          aria-label="取消重命名"
                          title="取消"
                          onClick={() => setEditingId(null)}
                          className="grid h-6 w-6 place-items-center rounded-md border border-line bg-panel text-fg-mute hover:text-fg"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ) : (
                      <p className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-medium text-fg">{baseName(root.path)}</span>
                        {root.isSample && (
                          <span className="shrink-0 rounded border border-accent/25 bg-accent-soft/60 px-1.5 py-px text-[10px] text-accent">
                            示例曲库
                          </span>
                        )}
                      </p>
                    )}
                    <p className="truncate text-[10.5px] text-fg-mute" title={root.path}>
                      {root.path}
                    </p>
                    <p className="mt-1 text-[10.5px] text-fg-mute">
                      {counts.get(root.id) ?? 0} 首 · 上次扫描{' '}
                      {root.lastScanAt > 0 ? formatDate(root.lastScanAt) : '尚未扫描'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label="重新扫描此目录"
                      title="重新扫描此目录"
                      onClick={() => void handleRescan(root)}
                      disabled={busyId !== null || scanning}
                      className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel text-fg-mute transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
                    >
                      <RefreshCw size={11} />
                    </button>
                    {!root.isSample && (
                      <button
                        type="button"
                        aria-label="重命名目录"
                        title="重命名目录"
                        onClick={() => startRename(root)}
                        disabled={busyId !== null || scanning || editingId !== null}
                        className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel text-fg-mute transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
                      >
                        <PencilLine size={11} />
                      </button>
                    )}
                    {!root.isSample && (
                      <button
                        type="button"
                        aria-label="移除目录"
                        title="移除目录（不删文件）"
                        onClick={() => void handleRemove(root)}
                        disabled={busyId !== null || scanning}
                        className={cn(
                          'grid h-7 w-7 place-items-center rounded-md border border-line bg-panel text-fg-mute transition-colors',
                          'hover:border-danger/40 hover:text-danger disabled:opacity-40'
                        )}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-line bg-panel-2/30 px-5 py-3">
          <span className="text-[11px] text-fg-mute">
            {roots.length > 0 ? `共 ${roots.length} 个目录` : '支持任意数量的曲谱目录'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void bindFolder()}
              disabled={scanning}
              className="flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-1.5 text-[12px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-60"
            >
              {scanning ? <Loader2 size={12} className="animate-spin" /> : <FolderPlus size={12} />}
              {scanning ? '扫描中…' : '添加文件夹'}
            </button>
            <button
              type="button"
              onClick={closeFolders}
              disabled={scanning}
              className="rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[12px] text-fg-dim transition-colors hover:text-fg disabled:opacity-40"
            >
              关闭
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
