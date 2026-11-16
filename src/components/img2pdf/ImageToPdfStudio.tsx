import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable'
import {
  ArrowLeft,
  FileDown,
  Images,
  Loader2,
  Plus,
  Trash2,
  TriangleAlert,
  Upload,
  X
} from 'lucide-react'
import { ExportPdfModal } from '@/components/img2pdf/ExportPdfModal'
import { SortableImageCard } from '@/components/img2pdf/SortableImageCard'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/format'
import { useImg2PdfStore, type Img2PdfItem } from '@/store/useImg2PdfStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { ImportedImage } from '@/types/api'

const IMAGE_EXTENSION = /\.(png|jpe?g|webp|bmp|gif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXTENSION.test(file.name)
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '')
}

function createId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `img-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function ImageToPdfStudio(): JSX.Element {
  const items = useImg2PdfStore((state) => state.items)
  const title = useImg2PdfStore((state) => state.title)
  const addItems = useImg2PdfStore((state) => state.addItems)
  const addBlobItems = useImg2PdfStore((state) => state.addBlobItems)
  const removeItem = useImg2PdfStore((state) => state.removeItem)
  const rotateItem = useImg2PdfStore((state) => state.rotateItem)
  const reorder = useImg2PdfStore((state) => state.reorder)
  const setTitle = useImg2PdfStore((state) => state.setTitle)
  const reset = useImg2PdfStore((state) => state.reset)

  const closeImg2Pdf = useLibraryStore((state) => state.closeImg2Pdf)
  const folder = useLibraryStore((state) => state.folder)

  const [importing, setImporting] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 }
    })
  )

  const totalSize = useMemo(() => items.reduce((sum, item) => sum + item.size, 0), [items])
  const previewItem = items.find((item) => item.id === previewId) ?? null

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(null), 5000)
    return () => window.clearTimeout(timer)
  }, [message])

  const noteAdded = (added: number, incoming: number, first: ImportedImage | undefined): void => {
    if (added > 0 && !title.trim() && first) {
      setTitle(baseName(first.fileName))
    }
    if (incoming > 0 && added === 0) {
      setMessage({ kind: 'error', text: '这些图片已经在列表里了' })
    } else if (added > 0) {
      setMessage({ kind: 'ok', text: `已加入 ${added} 张图片` })
    }
  }

  const handleImported = (images: ImportedImage[]): void => {
    if (images.length === 0) return
    const added = addItems(images)
    noteAdded(added, images.length, images[0])
  }

  const handlePick = async (): Promise<void> => {
    if (importing) return
    setImporting(true)
    setMessage(null)
    try {
      const images = await window.api.img2pdf.pickImages()
      handleImported(images)
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : '导入图片失败' })
    } finally {
      setImporting(false)
    }
  }

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>): Promise<void> => {
    event.preventDefault()
    setDragActive(false)
    const files = [...event.dataTransfer.files].filter(isImageFile)
    if (files.length === 0) {
      setMessage({ kind: 'error', text: '没有找到可导入的图片' })
      return
    }

    const paths: string[] = []
    const blobs: Array<Omit<Img2PdfItem, 'rotation'>> = []

    for (const file of files) {
      let filePath = ''
      try {
        filePath = window.api.system.pathForFile(file)
      } catch {
        filePath = ''
      }

      if (filePath) {
        paths.push(filePath)
      } else {
        blobs.push({
          id: createId(),
          filePath: '',
          fileName: file.name,
          url: URL.createObjectURL(file),
          size: file.size
        })
      }
    }

    let added = 0
    try {
      if (paths.length > 0) {
        const imported = await window.api.img2pdf.addImages(paths)
        added += addItems(imported)
      }
      if (blobs.length > 0) {
        added += addBlobItems(blobs)
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : '导入图片失败' })
      return
    }

    const first = files[0]
    if (added > 0 && !title.trim() && first) {
      setTitle(baseName(first.name))
    }
    if (added === 0) {
      setMessage({ kind: 'error', text: '这些图片已经在列表里了' })
    } else {
      setMessage({ kind: 'ok', text: `已加入 ${added} 张图片` })
    }
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    reorder(String(active.id), String(over.id))
  }

  const handleClear = (): void => {
    if (!window.confirm('清空当前图片列表？')) return
    reset()
    setMessage(null)
  }

  return (
    <div
      className="relative flex h-full min-w-0 flex-col bg-ink"
      data-image-dropzone
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        if (!dragActive) setDragActive(true)
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragActive(false)
      }}
      onDrop={(event) => void handleDrop(event)}
    >
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line px-4">
        <button
          type="button"
          aria-label="返回曲库"
          onClick={closeImg2Pdf}
          className="grid h-7 w-7 place-items-center rounded-md border border-line bg-panel-2 text-fg-dim transition-colors hover:text-fg"
        >
          <ArrowLeft size={13} />
        </button>

        <div className="ml-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[14px] font-semibold text-fg">图片拼谱</h1>
            <span className="rounded border border-line bg-panel-2 px-1.5 py-px text-[10px] text-fg-mute">
              {items.length} 张
            </span>
            {totalSize > 0 && (
              <span className="text-[10px] text-fg-mute">{formatBytes(totalSize)}</span>
            )}
          </div>
          <p className="text-[10px] text-fg-mute">拖拽排序 · 旋转校正 · 合成为 PDF</p>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-danger/30 hover:text-danger"
            >
              <Trash2 size={12} />
              清空
            </button>
          )}
          <button
            type="button"
            onClick={() => void handlePick()}
            disabled={importing}
            className="flex items-center gap-1 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11px] text-fg-dim transition-colors hover:border-line-strong hover:text-fg disabled:opacity-40"
          >
            {importing ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            导入图片
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            disabled={items.length === 0}
            className="flex items-center gap-1 rounded-lg border border-accent/30 bg-accent-soft/70 px-2.5 py-1.5 text-[11px] text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
          >
            <FileDown size={12} />
            导出 PDF
          </button>
        </div>
      </header>

      {message && (
        <div
          className={cn(
            'flex shrink-0 items-center gap-2 border-b px-4 py-1.5 text-[10.5px]',
            message.kind === 'ok'
              ? 'border-ok/20 bg-ok/10 text-ok'
              : 'border-danger/25 bg-danger/10 text-danger'
          )}
        >
          {message.kind === 'ok' ? (
            <Upload size={12} />
          ) : (
            <TriangleAlert size={12} />
          )}
          <span className="truncate">{message.text}</span>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="flex w-full max-w-[460px] flex-col items-center rounded-2xl border border-dashed border-line-strong/70 bg-panel/50 px-8 py-12 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-panel-2 text-fg-mute">
                <Images size={20} />
              </div>
              <p className="mt-3 text-[13px] font-medium text-fg">把谱图拖进来</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-fg-mute">
                支持 PNG / JPEG / WebP / BMP / GIF，一次最多 50 张。
                也可以从文件选择器导入。
              </p>
              <button
                type="button"
                onClick={() => void handlePick()}
                disabled={importing}
                className="mt-4 flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/70 px-3 py-1.5 text-[11px] text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
              >
                {importing ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                选择图片
              </button>
            </div>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={items.map((item) => item.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {items.map((item, index) => (
                  <SortableImageCard
                    key={item.id}
                    item={item}
                    index={index}
                    onRotate={(delta) => rotateItem(item.id, delta)}
                    onRemove={() => removeItem(item.id)}
                    onPreview={() => setPreviewId(item.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-line px-4 text-[10px] text-fg-mute">
        <span className="flex items-center gap-1.5">
          <Images size={11} />
          {items.length === 0 ? '等待导入谱图' : `${items.length} 张图片 · 约 ${items.length} 页`}
        </span>
        <span>拖拽卡片排序 · 点击右下角预览</span>
      </footer>

      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-ink/70 backdrop-blur-sm">
          <div className="flex items-center gap-2 rounded-xl border border-accent/40 bg-panel px-4 py-3 text-[12px] text-accent">
            <Upload size={16} />
            松开鼠标导入图片
          </div>
        </div>
      )}

      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-8">
          <button
            type="button"
            aria-label="关闭预览"
            onClick={() => setPreviewId(null)}
            className="absolute inset-0 cursor-default bg-black/75"
          />
          <div className="relative flex max-h-full max-w-full flex-col overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
              <span className="truncate text-[11.5px] text-fg">{previewItem.fileName}</span>
              <span className="text-[10px] text-fg-mute">{formatBytes(previewItem.size)}</span>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setPreviewId(null)}
                className="ml-auto rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex min-h-0 items-center justify-center bg-[#06070a] p-6">
              <img
                src={previewItem.url}
                alt={previewItem.fileName}
                className="max-h-[72vh] max-w-[78vw] object-contain transition-transform"
                style={{ transform: `rotate(${previewItem.rotation}deg)` }}
                draggable={false}
              />
            </div>
          </div>
        </div>
      )}

      <ExportPdfModal open={exportOpen} onClose={() => setExportOpen(false)} defaultDir={folder ?? undefined} />
    </div>
  )
}
