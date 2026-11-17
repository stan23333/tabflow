import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import { Check, Loader2, Star, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { useLibraryStore } from '@/store/useLibraryStore'

const inputClass =
  'w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[13px] text-fg placeholder:text-fg-mute focus:border-line-strong focus:outline-none'

const labelClass = 'mb-1 block text-[11px] uppercase tracking-[0.12em] text-fg-mute'

interface FormState {
  title: string
  artist: string
  key: string
  capo: string
  bpm: string
  tags: string
  favorite: boolean
}

const EMPTY_FORM: FormState = {
  title: '',
  artist: '',
  key: '',
  capo: '0',
  bpm: '',
  tags: '',
  favorite: false
}

export function SongMetadataDrawer(): JSX.Element | null {
  const metadataSongId = useLibraryStore((state) => state.metadataSongId)
  const songs = useLibraryStore((state) => state.songs)
  const playlists = useLibraryStore((state) => state.playlists)
  const closeMetadata = useLibraryStore((state) => state.closeMetadata)
  const updateSong = useLibraryStore((state) => state.updateSong)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)

  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!metadataSongId) return
    const song = useLibraryStore.getState().songs.find((item) => item.id === metadataSongId)
    if (!song) return
    setForm({
      title: song.title,
      artist: song.artist,
      key: song.key,
      capo: String(song.capo),
      bpm: song.bpm === null ? '' : String(song.bpm),
      tags: song.tags.join(', '),
      favorite: song.favorite
    })
  }, [metadataSongId])

  useEffect(() => {
    if (!metadataSongId) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeMetadata()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [metadataSongId, closeMetadata])

  const song = songs.find((item) => item.id === metadataSongId)
  if (!song) return null

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]): void => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleSave = async (): Promise<void> => {
    const capo = Math.min(12, Math.max(0, Number.parseInt(form.capo, 10) || 0))
    const parsedBpm = Number.parseInt(form.bpm, 10)
    const bpm = form.bpm.trim() && Number.isFinite(parsedBpm) ? parsedBpm : null
    const tags = form.tags
      .split(/[,，、;/]/)
      .map((tag) => tag.trim())
      .filter(Boolean)

    setSaving(true)
    const saved = await updateSong(song.id, {
      title: form.title,
      artist: form.artist,
      key: form.key,
      capo,
      bpm,
      tags,
      favorite: form.favorite
    })
    setSaving(false)
    if (saved) closeMetadata()
  }

  return (
    <div className="fixed inset-0 z-40">
      <button
        type="button"
        aria-label="关闭元数据面板"
        onClick={closeMetadata}
        className="absolute inset-0 cursor-default bg-black/50"
      />

      <aside className="absolute right-0 top-0 flex h-full w-[400px] flex-col border-l border-line bg-panel shadow-[-24px_0_60px_-30px_var(--shadow-strong)]">
        <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 pb-3.5 pt-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">曲目信息</p>
            <h2 className="mt-1 truncate text-[16px] font-semibold text-fg">{song.title}</h2>
            <p className="mt-0.5 truncate font-mono text-[11px] text-fg-mute" title={song.filePath}>
              {song.fileName}
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={closeMetadata}
            className="rounded p-1 text-fg-mute transition-colors hover:bg-panel-2 hover:text-fg"
          >
            <X size={14} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <label className={labelClass} htmlFor="meta-title">
              标题
            </label>
            <input
              id="meta-title"
              value={form.title}
              onChange={(event) => updateField('title', event.target.value)}
              className={inputClass}
              spellCheck={false}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="meta-artist">
              歌手
            </label>
            <input
              id="meta-artist"
              value={form.artist}
              onChange={(event) => updateField('artist', event.target.value)}
              className={inputClass}
              spellCheck={false}
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={labelClass} htmlFor="meta-key">
                原调
              </label>
              <input
                id="meta-key"
                value={form.key}
                onChange={(event) => updateField('key', event.target.value)}
                placeholder="G"
                className={cn(inputClass, 'font-mono')}
                spellCheck={false}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="meta-capo">
                Capo
              </label>
              <input
                id="meta-capo"
                value={form.capo}
                onChange={(event) => updateField('capo', event.target.value)}
                inputMode="numeric"
                className={cn(inputClass, 'font-mono')}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="meta-bpm">
                BPM
              </label>
              <input
                id="meta-bpm"
                value={form.bpm}
                onChange={(event) => updateField('bpm', event.target.value)}
                placeholder="—"
                inputMode="numeric"
                className={cn(inputClass, 'font-mono')}
              />
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="meta-tags">
              标签（逗号分隔）
            </label>
            <input
              id="meta-tags"
              value={form.tags}
              onChange={(event) => updateField('tags', event.target.value)}
              placeholder="民谣, 扫弦, 练习"
              className={inputClass}
              spellCheck={false}
            />
          </div>

          <button
            type="button"
            onClick={() => updateField('favorite', !form.favorite)}
            className={cn(
              'flex w-full items-center justify-between rounded-lg border px-3 py-2 text-[13px] transition-colors',
              form.favorite
                ? 'border-accent/30 bg-accent-soft/60 text-accent'
                : 'border-line bg-panel-2 text-fg-dim hover:border-line-strong'
            )}
          >
            <span className="flex items-center gap-2">
              <Star size={13} fill={form.favorite ? 'currentColor' : 'none'} />
              收藏
            </span>
            <span className="text-[11px]">{form.favorite ? '已收藏' : '未收藏'}</span>
          </button>

          <div className="rounded-lg border border-line bg-panel-2/60 px-3 py-2.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-fg-mute">练习记录</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2 text-[12px] text-fg-dim">
              <span>练习次数：{song.practiceCount}</span>
              <span className="truncate">最近：{song.lastOpenedAt ? formatDate(song.lastOpenedAt) : '—'}</span>
              <span className="col-span-2 truncate">添加：{formatDate(song.addedAt)}</span>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-fg-mute">加入歌单</p>
            {playlists.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line-strong/70 px-3 py-2 text-[11.5px] text-fg-mute">
                还没有歌单，先在左侧「歌单」里新建。
              </p>
            ) : (
              <div className="space-y-1">
                {playlists.map((playlist) => {
                  const included = playlist.songIds.includes(song.id)
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() =>
                        included
                          ? void removeSongFromPlaylist(playlist.id, song.id)
                          : void addSongToPlaylist(playlist.id, song.id)
                      }
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-fg-dim transition-colors hover:bg-panel-2"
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
                      <span className="flex-1 truncate">{playlist.name}</span>
                      <span className="text-[10.5px] text-fg-mute">{included ? '已加入' : '加入'}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <footer className="flex shrink-0 items-center gap-2 border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={closeMetadata}
            className="flex-1 rounded-lg border border-line bg-panel-2 px-3 py-2 text-[13px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-2 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-60"
          >
            {saving && <Loader2 size={12} className="animate-spin" />}
            保存
          </button>
        </footer>
      </aside>
    </div>
  )
}
