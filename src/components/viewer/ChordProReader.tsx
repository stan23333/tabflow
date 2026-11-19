import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import { ChordProFormatter, ChordProParser, Key } from 'chordsheetjs'
import { Loader2, Minus, Plus, RotateCcw, Sparkles, TriangleAlert } from 'lucide-react'
import { ChordProPaper } from '@/components/viewer/ChordProPaper'
import { ChordDiagramColumn } from '@/components/viewer/ChordDiagramColumn'
import { ChordProPreview, parseChordProPreview } from '@/components/viewer/ChordProPreview'
import type { Song } from '@/types/song'

const MIN_TRANSPOSE = -11
const MAX_TRANSPOSE = 11
const LAYOUT_KEY = 'tabflow.chordpro.layout'

type ReaderLayout = 'a4' | 'compact'

function readLayout(): ReaderLayout {
  try {
    return window.localStorage.getItem(LAYOUT_KEY) === 'compact' ? 'compact' : 'a4'
  } catch {
    return 'a4'
  }
}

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
  const [layout, setLayout] = useState<ReaderLayout>(readLayout)

  const changeLayout = (next: ReaderLayout): void => {
    setLayout(next)
    try {
      window.localStorage.setItem(LAYOUT_KEY, next)
    } catch {
      // 忽略：布局只在本会话生效。
    }
  }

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

  // 曲中转调（{key: C} 或「Key: C」纯文本）按当前移调量换算后展示。
  const sectionKeys = useMemo(() => {
    if (!source) return []
    return parseChordProPreview(source)
      .flatMap((block) => (block.kind === 'modulation' ? [block.text] : []))
      .map((raw) => {
        try {
          const key = Key.parse(raw)
          return key && transpose !== 0 ? key.transpose(transpose).toString() : raw
        } catch {
          return raw
        }
      })
  }, [source, transpose])

  const changeTranspose = (delta: number): void => {
    setTranspose((current) => Math.min(MAX_TRANSPOSE, Math.max(MIN_TRANSPOSE, current + delta)))
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <span className="text-[11px] uppercase tracking-[0.12em] text-fg-mute">移调</span>

        <button
          type="button"
          aria-label="降半音"
          onClick={() => changeTranspose(-1)}
          disabled={transpose <= MIN_TRANSPOSE}
          className="grid h-8 w-8 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <Minus size={12} />
        </button>

        <span className="w-10 text-center text-[12px] tabular-nums text-fg">
          {transpose > 0 ? `+${transpose}` : transpose}
        </span>

        <button
          type="button"
          aria-label="升半音"
          onClick={() => changeTranspose(1)}
          disabled={transpose >= MAX_TRANSPOSE}
          className="grid h-8 w-8 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <Plus size={12} />
        </button>

        <button
          type="button"
          onClick={() => setTranspose(0)}
          disabled={transpose === 0}
          className="flex h-8 items-center gap-1 rounded-md border border-line bg-panel-2 px-2 text-[12px] text-fg-dim transition-colors hover:text-fg disabled:opacity-35"
        >
          <RotateCcw size={11} />
          重置
        </button>

        {(keyInfo.current || sectionKeys.length > 0) && (
          <span className="ml-1 rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[11px] text-fg-dim">
            当前调{' '}
            <span className="font-mono text-accent">
              {[keyInfo.current, ...sectionKeys].filter(Boolean).join(' → ')}
            </span>
            {transpose !== 0 && keyInfo.original ? `（原调 ${keyInfo.original}）` : ''}
          </span>
        )}

        {song.capo > 0 && (
          <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[11px] text-fg-dim">
            Capo {song.capo}
          </span>
        )}

        <span className="ml-auto flex items-center gap-1 rounded-md border border-line bg-panel p-0.5">
          {(['a4', 'compact'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => changeLayout(option)}
              className={
                layout === option
                  ? 'rounded px-2 py-[3px] text-[11.5px] bg-panel-3 text-fg'
                  : 'rounded px-2 py-[3px] text-[11.5px] text-fg-mute transition-colors hover:text-fg'
              }
            >
              {option === 'a4' ? 'A4 版式' : '紧凑'}
            </button>
          ))}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading && (
          <div className="flex h-full items-center justify-center gap-2 text-[12px] text-fg-mute">
            <Loader2 size={13} className="animate-spin" />
            正在读取曲谱…
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto mt-10 flex max-w-[460px] items-start gap-2 rounded-xl border border-danger/25 bg-danger/10 px-4 py-3 text-[12px] leading-relaxed text-danger">
            <TriangleAlert size={13} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {!loading && !error && source === null && (
          <p className="px-6 py-10 text-center text-[12px] text-fg-mute">没有可预览的内容。</p>
        )}

        {!loading && !error && source !== null && layout === 'a4' && (
          <ChordProPaper song={song} source={displaySource} />
        )}

        {!loading && !error && source !== null && layout === 'compact' && (
          <div className="flex items-start gap-4 px-5 py-5">
            <div className="min-w-0 flex-1">
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] text-fg-mute">
                <Sparkles size={10} className="text-accent/70" />
                ChordPro 阅读预览
              </div>
              <div className="rounded-xl border border-line bg-paper px-7 py-6 shadow-[0_18px_40px_-28px_var(--shadow-strong)]">
                <ChordProPreview source={displaySource} />
              </div>
            </div>
            <ChordDiagramColumn source={displaySource} />
          </div>
        )}
      </div>
    </div>
  )
}
