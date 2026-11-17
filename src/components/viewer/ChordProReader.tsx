import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import { ChordProFormatter, ChordProParser, Key } from 'chordsheetjs'
import { ArrowUpRight, Loader2, Minus, Plus, RotateCcw, Sparkles, TriangleAlert } from 'lucide-react'
import { ChordProPreview } from '@/components/viewer/ChordProPreview'
import type { Song } from '@/types/song'

const MIN_TRANSPOSE = -11
const MAX_TRANSPOSE = 11

export function ChordProReader({
  song,
  source,
  loading,
  error
}: {
  song: Song
  source: string | null
  loading: boolean
  error: string | null
}): JSX.Element {
  const [transpose, setTranspose] = useState(0)

  useEffect(() => {
    setTranspose(0)
  }, [song.id])

  const parsed = useMemo(() => {
    if (!source) return null
    try {
      return new ChordProParser().parse(source)
    } catch {
      return null
    }
  }, [source])

  const displaySource = useMemo(() => {
    if (!source || !parsed || transpose === 0) return source ?? ''
    try {
      return new ChordProFormatter().format(parsed.transpose(transpose))
    } catch {
      return source
    }
  }, [source, parsed, transpose])

  const keyInfo = useMemo(() => {
    const raw = parsed?.metadata.getSingleMetadataValue('key')
    if (typeof raw !== 'string' || !raw.trim()) return { original: '', current: '' }

    const original = raw.trim()
    try {
      const key = Key.parse(original)
      const current = transpose === 0 ? original : (key?.transpose(transpose)?.toString() ?? original)
      return { original, current }
    } catch {
      return { original, current: original }
    }
  }, [parsed, transpose])

  const changeTranspose = (delta: number): void => {
    setTranspose((current) => Math.min(MAX_TRANSPOSE, Math.max(MIN_TRANSPOSE, current + delta)))
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <span className="text-[10px] uppercase tracking-[0.12em] text-fg-mute">移调</span>

        <button
          type="button"
          aria-label="降半音"
          onClick={() => changeTranspose(-1)}
          disabled={transpose <= MIN_TRANSPOSE}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <Minus size={12} />
        </button>

        <span className="w-10 text-center text-[11px] tabular-nums text-fg">
          {transpose > 0 ? `+${transpose}` : transpose}
        </span>

        <button
          type="button"
          aria-label="升半音"
          onClick={() => changeTranspose(1)}
          disabled={transpose >= MAX_TRANSPOSE}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <Plus size={12} />
        </button>

        <button
          type="button"
          onClick={() => setTranspose(0)}
          disabled={transpose === 0}
          className="flex h-7 items-center gap-1 rounded-md border border-line bg-panel-2 px-2 text-[11px] text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <RotateCcw size={11} />
          重置
        </button>

        {keyInfo.current && (
          <span className="ml-1 rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-fg-dim">
            当前调 <span className="font-mono text-accent">{keyInfo.current}</span>
            {transpose !== 0 && keyInfo.original ? `（原调 ${keyInfo.original}）` : ''}
          </span>
        )}

        {song.capo > 0 && (
          <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-fg-dim">
            Capo {song.capo}
          </span>
        )}

        <span className="ml-auto hidden items-center gap-1 text-[10px] text-fg-mute sm:flex">
          实时移调，不改源文件
          <ArrowUpRight size={10} />
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[780px] px-7 py-6">
          <div className="mb-2.5 flex items-center justify-between text-[10px] text-fg-mute">
            <span className="flex items-center gap-1.5">
              <Sparkles size={10} className="text-accent/70" />
              ChordPro 阅读预览
            </span>
            <span>指法图与 A4 导出在「在工坊编辑」里</span>
          </div>

          <div className="rounded-xl border border-line bg-paper px-7 py-6 shadow-[0_18px_40px_-28px_var(--shadow-strong)]">
            {loading && (
              <div className="flex items-center gap-2 py-8 text-[11px] text-fg-mute">
                <Loader2 size={13} className="animate-spin" />
                正在读取曲谱…
              </div>
            )}

            {!loading && error && (
              <div className="flex items-start gap-2 py-6 text-[11px] leading-relaxed text-danger">
                <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            {!loading && !error && source !== null && <ChordProPreview source={displaySource} />}

            {!loading && !error && source === null && (
              <p className="py-6 text-[11px] text-fg-mute">没有可预览的内容。</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
