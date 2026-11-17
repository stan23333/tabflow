import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import { Check, FileDown, Loader2, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { imageToPdfPage } from '@/lib/image-utils'
import { useImg2PdfStore } from '@/store/useImg2PdfStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { Img2PdfLayout, Img2PdfQuality } from '@/types/api'

const LAYOUTS: Array<{ value: Img2PdfLayout; title: string; description: string }> = [
  { value: 'a4', title: 'A4 留边', description: '12mm 页边距，适合打印' },
  { value: 'a4-full', title: 'A4 满版', description: '无页边距，图片尽量大' },
  { value: 'original', title: '原图尺寸', description: '按 96 DPI 生成页面' }
]

const QUALITIES: Array<{ value: Img2PdfQuality; title: string; description: string }> = [
  { value: 'jpeg', title: 'JPEG 85%', description: '体积小，适合照片' },
  { value: 'png', title: 'PNG 无损', description: '线条更清晰，体积大' }
]

interface ExportStatus {
  kind: 'ok' | 'error'
  text: string
}

export function ExportPdfModal({
  open,
  onClose,
  defaultDir
}: {
  open: boolean
  onClose: () => void
  defaultDir?: string
}): JSX.Element | null {
  const items = useImg2PdfStore((state) => state.items)
  const title = useImg2PdfStore((state) => state.title)
  const artist = useImg2PdfStore((state) => state.artist)
  const layout = useImg2PdfStore((state) => state.layout)
  const quality = useImg2PdfStore((state) => state.quality)
  const setTitle = useImg2PdfStore((state) => state.setTitle)
  const setArtist = useImg2PdfStore((state) => state.setArtist)
  const setLayout = useImg2PdfStore((state) => state.setLayout)
  const setQuality = useImg2PdfStore((state) => state.setQuality)
  const refresh = useLibraryStore((state) => state.refresh)

  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<ExportStatus | null>(null)

  useEffect(() => {
    if (!open) {
      setStatus(null)
      setProgress(0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !exporting) onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, exporting, onClose])

  if (!open) return null

  const handleExport = async (): Promise<void> => {
    if (exporting || items.length === 0) return
    const effectiveTitle = title.trim() || '图片拼谱'
    if (!title.trim()) setTitle(effectiveTitle)

    setExporting(true)
    setProgress(0)
    setStatus(null)
    try {
      const pages = []
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index]
        pages.push(await imageToPdfPage(item.url, item.rotation, quality))
        setProgress(index + 1)
      }

      const result = await window.api.img2pdf.exportPdf({
        title: effectiveTitle,
        artist,
        layout,
        quality,
        pages,
        defaultDir
      })

      if (!result.saved) {
        setStatus({ kind: 'ok', text: '已取消导出' })
        return
      }

      await refresh()
      setStatus({
        kind: 'ok',
        text: result.indexed
          ? `已导出并入库：${result.filePath}`
          : `已导出：${result.filePath}（不在曲库目录内，未自动入库）`
      })
    } catch (error) {
      setStatus({
        kind: 'error',
        text: error instanceof Error ? error.message : '导出失败'
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭导出面板"
        onClick={() => {
          if (!exporting) onClose()
        }}
        className="absolute inset-0 cursor-default bg-black/55"
      />

      <div className="relative flex w-[480px] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-fg-mute">导出</p>
            <h2 className="mt-1 text-[16px] font-semibold text-fg">图片拼谱 PDF</h2>
            <p className="mt-0.5 text-[11px] text-fg-mute">{items.length} 张图片 · {items.length} 页</p>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            disabled={exporting}
            className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg disabled:opacity-40"
          >
            <X size={14} />
          </button>
        </header>

        <div className="space-y-4 px-5 py-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-fg-mute" htmlFor="img2pdf-title">
                标题
              </label>
              <input
                id="img2pdf-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="图片拼谱"
                className="w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[13px] text-fg placeholder:text-fg-mute focus:border-line-strong focus:outline-none"
                spellCheck={false}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-fg-mute" htmlFor="img2pdf-artist">
                歌手
              </label>
              <input
                id="img2pdf-artist"
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                placeholder="可选"
                className="w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[13px] text-fg placeholder:text-fg-mute focus:border-line-strong focus:outline-none"
                spellCheck={false}
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-fg-mute">页面规格</p>
            <div className="space-y-1">
              {LAYOUTS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setLayout(option.value)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors',
                    layout === option.value
                      ? 'border-accent/35 bg-accent-soft/40'
                      : 'border-line bg-panel-2/60 hover:border-line-strong'
                  )}
                >
                  <span
                    className={cn(
                      'grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border',
                      layout === option.value ? 'border-accent' : 'border-line-strong'
                    )}
                  >
                    {layout === option.value && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] text-fg">{option.title}</span>
                    <span className="block text-[10.5px] text-fg-mute">{option.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-fg-mute">图片质量</p>
            <div className="grid grid-cols-2 gap-2">
              {QUALITIES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setQuality(option.value)}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-left transition-colors',
                    quality === option.value
                      ? 'border-accent/35 bg-accent-soft/40'
                      : 'border-line bg-panel-2/60 hover:border-line-strong'
                  )}
                >
                  <span className="block text-[12.5px] text-fg">{option.title}</span>
                  <span className="mt-0.5 block text-[10.5px] text-fg-mute">{option.description}</span>
                </button>
              ))}
            </div>
          </div>

          {exporting && (
            <div className="rounded-lg border border-line bg-panel-2/60 px-3 py-2">
              <div className="flex items-center gap-2 text-[11.5px] text-fg-dim">
                <Loader2 size={12} className="animate-spin text-accent" />
                正在处理图片 {progress} / {items.length}
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-panel-3">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${items.length ? (progress / items.length) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}

          {status && (
            <div
              className={cn(
                'flex items-start gap-2 rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed',
                status.kind === 'ok'
                  ? 'border-ok/25 bg-ok/10 text-ok'
                  : 'border-danger/25 bg-danger/10 text-danger'
              )}
            >
              {status.kind === 'ok' ? (
                <Check size={12} className="mt-0.5 shrink-0" />
              ) : (
                <TriangleAlert size={12} className="mt-0.5 shrink-0" />
              )}
              <span className="break-all">{status.text}</span>
            </div>
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="flex-1 rounded-lg border border-line bg-panel-2 px-3 py-2 text-[13px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting || items.length === 0}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-accent/35 bg-accent/90 px-3 py-2 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-50"
          >
            {exporting ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />}
            {exporting ? '导出中…' : '导出 PDF'}
          </button>
        </footer>
      </div>
    </div>
  )
}
