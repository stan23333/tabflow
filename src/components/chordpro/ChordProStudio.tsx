import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { JSX } from 'react'
import {
  ArrowLeft,
  Check,
  FileDown,
  Loader2,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  TriangleAlert,
  Undo2
} from 'lucide-react'
import { ChordDiagramBar } from '@/components/chordpro/ChordDiagramBar'
import { SyntaxToolbar } from '@/components/chordpro/SyntaxToolbar'
import { buildPrintHtml, type PrintDiagram } from '@/components/chordpro/PrintTemplate'
import { ChordProPreview } from '@/components/viewer/ChordProPreview'
import { extractChordNames, renderChordDiagram } from '@/lib/chord-diagrams'
import { transposedKey, transposeChordPro } from '@/lib/chordpro-engine'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { Song } from '@/types/song'

const MIN_TRANSPOSE = -11
const MAX_TRANSPOSE = 11

interface StatusMessage {
  kind: 'ok' | 'error'
  text: string
}

function songMetaLine(song: Song): string {
  const parts = [`ChordPro`, song.fileName]
  if (song.key) parts.push(`原调 ${song.key}`)
  if (song.capo > 0) parts.push(`Capo ${song.capo}`)
  return parts.join(' · ')
}

export function ChordProStudio(): JSX.Element {
  const songs = useLibraryStore((state) => state.songs)
  const studioSongId = useLibraryStore((state) => state.studioSongId)
  const closeStudio = useLibraryStore((state) => state.closeStudio)
  const openNewSong = useLibraryStore((state) => state.openNewSong)
  const refresh = useLibraryStore((state) => state.refresh)

  const song = songs.find((item) => item.id === studioSongId)

  const [draft, setDraft] = useState('')
  const [previewSource, setPreviewSource] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [transpose, setTranspose] = useState(0)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [status, setStatus] = useState<StatusMessage | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const lineNumbersRef = useRef<HTMLDivElement>(null)
  const selectionRef = useRef({ start: 0, end: 0 })
  const pendingSelectionRef = useRef<{ start: number; end: number; scrollTop: number } | null>(null)
  const savedDraftRef = useRef('')
  const historyRef = useRef<{ past: string[]; future: string[]; lastAt: number }>({
    past: [],
    future: [],
    lastAt: 0
  })

  useEffect(() => {
    if (!song) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setLoadError(null)
    setDirty(false)
    setTranspose(0)
    setStatus(null)
    historyRef.current = { past: [], future: [], lastAt: 0 }
    setCanUndo(false)
    setCanRedo(false)

    void window.api.library
      .readText(song.filePath)
      .then((text) => {
        if (cancelled) return
        savedDraftRef.current = text
        setDraft(text)
        setPreviewSource(text)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(error instanceof Error ? error.message : '读取曲谱失败')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [song?.id, song?.filePath])

  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewSource(draft), 200)
    return () => window.clearTimeout(timer)
  }, [draft])

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 5000)
    return () => window.clearTimeout(timer)
  }, [status])

  const displaySource = useMemo(() => transposeChordPro(previewSource, transpose), [previewSource, transpose])
  const currentKey = useMemo(() => transposedKey(previewSource, transpose), [previewSource, transpose])
  const originalKey = useMemo(() => transposedKey(previewSource, 0), [previewSource])
  const chordNames = useMemo(() => extractChordNames(displaySource, 24), [displaySource])
  const lineCount = Math.max(1, draft.split('\n').length)

  // 受控 textarea 更新 value 后浏览器会把光标丢到末尾；在提交后、绘制前恢复。
  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current
    if (!pending) return
    const textarea = textareaRef.current
    if (!textarea) return
    pendingSelectionRef.current = null
    if (document.activeElement !== textarea) textarea.focus({ preventScroll: true })
    textarea.setSelectionRange(pending.start, pending.end)
    textarea.scrollTop = pending.scrollTop
    if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = pending.scrollTop
  }, [draft])

  /** 连续输入 500ms 内合并为一步撤销；工具栏插入等动作单独成步。 */
  const recordHistory = (previous: string, coalesce = true): void => {
    const history = historyRef.current
    const now = Date.now()
    if (!coalesce || history.past.length === 0 || now - history.lastAt > 500) {
      history.past.push(previous)
      if (history.past.length > 100) history.past.shift()
    }
    history.lastAt = coalesce ? now : 0
    history.future = []
    setCanUndo(true)
    setCanRedo(false)
  }

  const undo = (): void => {
    const history = historyRef.current
    const previous = history.past.pop()
    if (previous === undefined) return

    const textarea = textareaRef.current
    const caret = textarea ? textarea.selectionStart : previous.length
    const scrollTop = textarea ? textarea.scrollTop : 0

    history.future.push(draft)
    history.lastAt = 0
    pendingSelectionRef.current = {
      start: Math.min(caret, previous.length),
      end: Math.min(caret, previous.length),
      scrollTop
    }
    setDraft(previous)
    setDirty(previous !== savedDraftRef.current)
    setCanUndo(history.past.length > 0)
    setCanRedo(true)
  }

  const redo = (): void => {
    const history = historyRef.current
    const next = history.future.pop()
    if (next === undefined) return

    const textarea = textareaRef.current
    const caret = textarea ? textarea.selectionStart : next.length
    const scrollTop = textarea ? textarea.scrollTop : 0

    history.past.push(draft)
    history.lastAt = 0
    pendingSelectionRef.current = {
      start: Math.min(caret, next.length),
      end: Math.min(caret, next.length),
      scrollTop
    }
    setDraft(next)
    setDirty(next !== savedDraftRef.current)
    setCanUndo(true)
    setCanRedo(history.future.length > 0)
  }

  const handleBack = (): void => {
    if (dirty && !window.confirm('还有未保存的修改，确定离开 ChordPro 工坊吗？')) return
    closeStudio()
  }

  const rememberSelection = (): void => {
    const textarea = textareaRef.current
    if (!textarea) return
    selectionRef.current = { start: textarea.selectionStart, end: textarea.selectionEnd }
  }

  const insertSnippet = (before: string, after: string): void => {
    const textarea = textareaRef.current
    if (!textarea) return

    // 以 DOM 里的最新内容为准；失去焦点时用上一次记录的选区，避免插到开头。
    const value = textarea.value
    const focused = document.activeElement === textarea
    const rawStart = focused ? textarea.selectionStart : selectionRef.current.start
    const rawEnd = focused ? textarea.selectionEnd : selectionRef.current.end
    const start = Math.min(Math.max(0, rawStart), value.length)
    const end = Math.min(Math.max(start, rawEnd), value.length)
    const selected = value.slice(start, end)
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`
    const caretStart = start + before.length
    const caretEnd = caretStart + selected.length
    const scrollTop = textarea.scrollTop

    recordHistory(value, false)
    setDraft(next)
    setDirty(next !== savedDraftRef.current)
    selectionRef.current = { start: caretStart, end: caretEnd }
    // 提交后由 layout effect 恢复光标与滚动位置，避免光标聚焦把整页带走。
    pendingSelectionRef.current = { start: caretStart, end: caretEnd, scrollTop }
  }

  const confirmTranspose = (): boolean => {
    if (transpose === 0) return true
    return window.confirm(
      `当前移调 ${transpose > 0 ? '+' : ''}${transpose} 仅影响预览与导出；保存会写入原始内容。是否继续？`
    )
  }

  const handleSave = async (): Promise<void> => {
    if (!song || saving) return
    if (!confirmTranspose()) return

    setSaving(true)
    try {
      await window.api.library.writeText(song.filePath, draft)
      savedDraftRef.current = draft
      setDirty(false)
      setStatus({ kind: 'ok', text: `已保存 ${song.fileName}` })
      await refresh()
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : '保存失败' })
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAs = async (): Promise<void> => {
    if (!song || saving) return
    if (!confirmTranspose()) return

    setSaving(true)
    try {
      const result = await window.api.library.saveTextAs(song.filePath, draft)
      if (result) {
        savedDraftRef.current = draft
        setDirty(false)
        setStatus({
          kind: 'ok',
          text: result.indexed
            ? `已另存为 ${result.filePath}`
            : `已另存为 ${result.filePath}（不在曲库目录内，未自动入库）`
        })
        await refresh()
      }
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : '另存失败' })
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async (): Promise<void> => {
    if (!song || exporting) return

    setExporting(true)
    try {
      const diagrams: PrintDiagram[] = chordNames
        .slice(0, 16)
        .map((name) => {
          const rendered = renderChordDiagram(name, 0, 'light')
          return rendered ? { display: name, svg: rendered.svg } : null
        })
        .filter((diagram): diagram is PrintDiagram => diagram !== null)

      const html = buildPrintHtml({
        source: previewSource,
        transpose,
        diagrams,
        fallbackTitle: song.title,
        fallbackArtist: song.artist
      })

      const result = await window.api.pdf.exportChordPro({
        html,
        suggestedName: song.title
      })

      if (result.saved) {
        setStatus({ kind: 'ok', text: `已导出 PDF：${result.filePath ?? ''}` })
      }
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : '导出失败' })
    } finally {
      setExporting(false)
    }
  }

  if (!song) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-ink">
        <p className="text-[13px] text-fg-dim">还没有可编辑的 ChordPro 曲谱</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openNewSong}
            className="rounded-lg border border-accent/30 bg-accent-soft/70 px-3 py-1.5 text-[11px] text-accent hover:bg-accent-soft"
          >
            新建曲谱
          </button>
          <button
            type="button"
            onClick={closeStudio}
            className="rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[11px] text-fg-dim hover:text-fg"
          >
            返回曲库
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-w-0 flex-col bg-ink">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line px-4">
        <button
          type="button"
          aria-label="返回曲库"
          onClick={handleBack}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg"
        >
          <ArrowLeft size={13} />
        </button>

        <div className="ml-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-[14px] font-semibold text-fg">{song.title}</h1>
            {dirty && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" title="未保存" />}
          </div>
          <p className="truncate text-[10px] text-fg-mute">{songMetaLine(song)}</p>
        </div>

        <div className="mx-2 h-5 w-px bg-line" />

        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel-2 p-0.5">
          <button
            type="button"
            aria-label="降半音"
            onClick={() => setTranspose((value) => Math.max(MIN_TRANSPOSE, value - 1))}
            disabled={transpose <= MIN_TRANSPOSE}
            className="grid h-6 w-6 place-items-center rounded text-fg-dim hover:text-fg disabled:opacity-30"
          >
            <Minus size={12} />
          </button>
          <span className="w-9 text-center font-mono text-[11px] tabular-nums text-fg">
            {transpose > 0 ? `+${transpose}` : transpose}
          </span>
          <button
            type="button"
            aria-label="升半音"
            onClick={() => setTranspose((value) => Math.min(MAX_TRANSPOSE, value + 1))}
            disabled={transpose >= MAX_TRANSPOSE}
            className="grid h-6 w-6 place-items-center rounded text-fg-dim hover:text-fg disabled:opacity-30"
          >
            <Plus size={12} />
          </button>
          <button
            type="button"
            aria-label="重置移调"
            onClick={() => setTranspose(0)}
            disabled={transpose === 0}
            className="grid h-6 w-6 place-items-center rounded text-fg-dim hover:text-fg disabled:opacity-30"
          >
            <RotateCcw size={11} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="撤销"
            title="撤销（Ctrl/Cmd + Z）"
            onClick={undo}
            disabled={!canUndo}
            className="grid h-6 w-6 place-items-center rounded border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-30"
          >
            <Undo2 size={12} />
          </button>
          <button
            type="button"
            aria-label="重做"
            title="重做（Ctrl/Cmd + Shift + Z）"
            onClick={redo}
            disabled={!canRedo}
            className="grid h-6 w-6 place-items-center rounded border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg disabled:opacity-30"
          >
            <Redo2 size={12} />
          </button>
        </div>

        {currentKey && (
          <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-fg-dim">
            当前调 <span className="font-mono text-accent">{currentKey}</span>
            {transpose !== 0 && originalKey ? `（原调 ${originalKey}）` : ''}
          </span>
        )}
        {song.capo > 0 && (
          <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-fg-dim">
            Capo {song.capo}
          </span>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || loading}
            className="flex items-center gap-1 rounded-lg border border-accent/30 bg-accent-soft/70 px-2.5 py-1.5 text-[11px] text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            保存
          </button>
          <button
            type="button"
            onClick={() => void handleSaveAs()}
            disabled={saving || loading}
            className="rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
          >
            另存为
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting || loading}
            className="flex items-center gap-1 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
          >
            {exporting ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />}
            导出 PDF
          </button>
        </div>
      </header>

      {status && (
        <div
          className={cn(
            'flex shrink-0 items-center gap-2 border-b px-4 py-1.5 text-[10.5px]',
            status.kind === 'ok'
              ? 'border-ok/20 bg-ok/10 text-ok'
              : 'border-danger/25 bg-danger/10 text-danger'
          )}
        >
          {status.kind === 'ok' ? <Check size={12} /> : <TriangleAlert size={12} />}
          <span className="truncate">{status.text}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col border-r border-line">
          <SyntaxToolbar onInsert={insertSnippet} />

          <div className="flex min-h-0 flex-1">
            <div
              ref={lineNumbersRef}
              className="w-11 shrink-0 overflow-hidden border-r border-line/70 bg-panel-2/30 py-3 text-right font-mono text-[11px] leading-[22px] text-fg-mute"
            >
              {Array.from({ length: lineCount }, (_, index) => (
                <div key={index} className="pr-2">
                  {index + 1}
                </div>
              ))}
            </div>

            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(event) => {
                const next = event.target.value
                recordHistory(draft)
                setDraft(next)
                setDirty(next !== savedDraftRef.current)
              }}
              onScroll={(event) => {
                if (lineNumbersRef.current) {
                  lineNumbersRef.current.scrollTop = event.currentTarget.scrollTop
                }
              }}
              onSelect={rememberSelection}
              onClick={rememberSelection}
              onBlur={rememberSelection}
              onKeyDown={(event) => {
                const withModifier = event.metaKey || event.ctrlKey
                if (withModifier && event.key.toLowerCase() === 'z') {
                  event.preventDefault()
                  if (event.shiftKey) redo()
                  else undo()
                  return
                }
                if (withModifier && event.key.toLowerCase() === 'y') {
                  event.preventDefault()
                  redo()
                  return
                }
                if (event.key === 'Tab') {
                  event.preventDefault()
                  insertSnippet('  ', '')
                }
              }}
              spellCheck={false}
              wrap="off"
              disabled={loading || Boolean(loadError)}
              className="min-h-0 min-w-0 flex-1 resize-none overflow-auto whitespace-pre bg-panel px-3 py-3 font-mono text-[12px] leading-[22px] text-fg caret-accent outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex h-8 shrink-0 items-center justify-between border-t border-line px-3 text-[10px] text-fg-mute">
            <span>{lineCount} 行 · {chordNames.length} 个和弦</span>
            <span>移调只影响预览与导出，保存写入原始内容</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col bg-workspace">
          <div className="shrink-0 border-b border-line bg-panel px-3 py-2">
            <ChordDiagramBar source={displaySource} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && (
              <div className="flex h-full items-center justify-center gap-2 text-[11px] text-fg-mute">
                <Loader2 size={14} className="animate-spin text-accent" />
                正在读取曲谱…
              </div>
            )}

            {!loading && loadError && (
              <div className="mx-auto mt-12 max-w-[420px] rounded-xl border border-danger/25 bg-danger/10 p-4 text-[11px] text-danger">
                <div className="flex items-center gap-2">
                  <TriangleAlert size={13} />
                  无法打开这首曲谱
                </div>
                <p className="mt-1.5 break-all leading-relaxed">{loadError}</p>
              </div>
            )}

            {!loading && !loadError && (
              <div className="mx-auto w-full max-w-[760px] px-5 py-5">
                <div className="rounded-xl border border-line bg-paper px-6 py-5 shadow-[0_18px_40px_-28px_var(--shadow-strong)]">
                  <ChordProPreview source={displaySource} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
