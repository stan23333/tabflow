import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import { FilePlus2, Loader2, TriangleAlert, X } from 'lucide-react'
import {
  buildChordProSource,
  TEMPLATE_OPTIONS,
  type NewSongTemplate
} from '@/lib/chordpro-new'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'

const KEY_OPTIONS = ['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em', 'Dm', 'Bm']

const fieldClass =
  'w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[12px] text-fg outline-none transition-colors placeholder:text-fg-mute focus:border-accent/40'

export function NewSongModal(): JSX.Element | null {
  const open = useLibraryStore((state) => state.newSongOpen)
  const closeNewSong = useLibraryStore((state) => state.closeNewSong)
  const openStudio = useLibraryStore((state) => state.openStudio)
  const refresh = useLibraryStore((state) => state.refresh)

  const [title, setTitle] = useState('未命名曲谱')
  const [artist, setArtist] = useState('')
  const [key, setKey] = useState('C')
  const [template, setTemplate] = useState<NewSongTemplate>('song')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle('未命名曲谱')
    setArtist('')
    setKey('C')
    setTemplate('song')
    setCreating(false)
    setError(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeNewSong()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, closeNewSong])

  if (!open) return null

  const submit = async (): Promise<void> => {
    if (creating) return
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('请先填写曲名')
      return
    }

    setCreating(true)
    setError(null)
    try {
      const result = await window.api.library.createText({
        title: trimmedTitle,
        content: buildChordProSource({ title: trimmedTitle, artist, key, template })
      })

      if (!result) return

      if (!result.indexed || !result.songId) {
        setError(`已创建 ${result.filePath}，但不在曲库目录内，未自动入库。请重新选择曲库目录内的位置。`)
        return
      }

      await refresh()
      closeNewSong()
      openStudio(result.songId)
    } catch (value) {
      setError(value instanceof Error ? value.message : '新建曲谱失败')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭新建曲谱"
        onClick={closeNewSong}
        className="absolute inset-0 cursor-default bg-black/55"
      />

      <div className="relative w-[480px] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent-soft/60 text-accent">
            <FilePlus2 size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.14em] text-fg-mute">ChordPro 工坊</p>
            <h2 className="mt-0.5 text-[15px] font-semibold text-fg">新建曲谱</h2>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={closeNewSong}
            className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
          >
            <X size={14} />
          </button>
        </header>

        <div className="space-y-3.5 px-5 py-4">
          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <label className="block">
              <span className="mb-1 block text-[10.5px] text-fg-mute">曲名</span>
              <input
                autoFocus
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void submit()
                }}
                placeholder="例如：夜航"
                className={fieldClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10.5px] text-fg-mute">歌手（可选）</span>
              <input
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                placeholder="未知歌手"
                className={fieldClass}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[10.5px] text-fg-mute">原调</span>
            <select
              value={key}
              onChange={(event) => setKey(event.target.value)}
              className={cn(fieldClass, 'appearance-none')}
            >
              {KEY_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="mb-1 block text-[10.5px] text-fg-mute">起始模板</span>
            <div className="space-y-1.5">
              {TEMPLATE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTemplate(option.value)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors',
                    template === option.value
                      ? 'border-accent/35 bg-accent-soft/40'
                      : 'border-line bg-panel-2/50 hover:border-line-strong'
                  )}
                >
                  <span
                    className={cn(
                      'mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border',
                      template === option.value ? 'border-accent' : 'border-line-strong'
                    )}
                  >
                    {template === option.value && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] text-fg">{option.label}</span>
                    <span className="block text-[10px] text-fg-mute">{option.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="rounded-lg border border-line/80 bg-panel-2/40 px-3 py-2 text-[10px] leading-relaxed text-fg-mute">
            下一步会打开系统保存对话框并写好文件；保存到曲库目录内会自动入库，创建后直接进入工坊编辑。
          </p>

          {error && (
            <p className="flex items-start gap-1.5 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[10.5px] leading-relaxed text-danger">
              <TriangleAlert size={12} className="mt-px shrink-0" />
              <span className="break-all">{error}</span>
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-line bg-panel-2/30 px-5 py-3">
          <button
            type="button"
            onClick={closeNewSong}
            className="rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[11px] text-fg-dim transition-colors hover:text-fg"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={creating}
            className="flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-1.5 text-[11px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-60"
          >
            {creating ? <Loader2 size={12} className="animate-spin" /> : <FilePlus2 size={12} />}
            {creating ? '创建中…' : '选择位置并创建'}
          </button>
        </footer>
      </div>
    </div>
  )
}
