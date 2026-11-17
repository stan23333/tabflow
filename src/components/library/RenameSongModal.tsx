import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import { Loader2, PencilLine, X } from 'lucide-react'
import { useLibraryStore } from '@/store/useLibraryStore'

const fieldClass =
  'w-full rounded-lg border border-line bg-panel-2 px-2.5 py-2 text-[13.5px] text-fg outline-none transition-colors placeholder:text-fg-mute focus:border-accent/40'

function splitName(fileName: string): { base: string; ext: string } {
  const index = fileName.lastIndexOf('.')
  if (index <= 0) return { base: fileName, ext: '' }
  return { base: fileName.slice(0, index), ext: fileName.slice(index) }
}

export function RenameSongModal(): JSX.Element | null {
  const songId = useLibraryStore((state) => state.renameSongId)
  const songs = useLibraryStore((state) => state.songs)
  const closeRenameSong = useLibraryStore((state) => state.closeRenameSong)
  const renameSong = useLibraryStore((state) => state.renameSong)

  const song = songs.find((item) => item.id === songId)
  const [title, setTitle] = useState('')
  const [baseName, setBaseName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!song) return
    const parts = splitName(song.fileName)
    setTitle(song.title)
    setBaseName(parts.base)
    setSaving(false)
    setError(null)
  }, [song?.id])

  useEffect(() => {
    if (!songId) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !saving) closeRenameSong()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [songId, saving, closeRenameSong])

  if (!song) return null

  const extension = splitName(song.fileName).ext

  const submit = async (): Promise<void> => {
    if (saving) return
    const nextTitle = title.trim()
    const nextBase = baseName.trim()
    if (!nextTitle) {
      setError('曲名不能为空')
      return
    }
    if (!nextBase) {
      setError('文件名不能为空')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await renameSong(song.id, { title: nextTitle, fileName: nextBase })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭重命名"
        onClick={closeRenameSong}
        className="absolute inset-0 cursor-default bg-black/55"
      />

      <div className="relative w-[460px] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent-soft/60 text-accent">
            <PencilLine size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">重命名</p>
            <h2 className="mt-0.5 truncate text-[15px] font-semibold text-fg">{song.fileName}</h2>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={closeRenameSong}
            className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
          >
            <X size={14} />
          </button>
        </header>

        <div className="space-y-3.5 px-5 py-4">
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-fg-mute">曲名</span>
            <input
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submit()
              }}
              className={fieldClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11.5px] text-fg-mute">文件名</span>
            <div className="flex items-center gap-1.5">
              <input
                value={baseName}
                onChange={(event) => setBaseName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void submit()
                }}
                className={fieldClass}
              />
              <span className="shrink-0 font-mono text-[12px] text-fg-mute">{extension || '无扩展名'}</span>
            </div>
          </label>

          <p className="rounded-lg border border-line/80 bg-panel-2/40 px-3 py-2 text-[11px] leading-relaxed text-fg-mute">
            只改文件名时不会移动文件位置；改文件名会同步重命名磁盘文件。歌单、收藏与练习记录不会断。
          </p>

          {error && (
            <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger">
              {error}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-line bg-panel-2/30 px-5 py-3">
          <button
            type="button"
            onClick={closeRenameSong}
            disabled={saving}
            className="rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[12px] text-fg-dim transition-colors hover:text-fg disabled:opacity-40"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-1.5 text-[12px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-60"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <PencilLine size={12} />}
            {saving ? '保存中…' : '保存'}
          </button>
        </footer>
      </div>
    </div>
  )
}
