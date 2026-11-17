import type { JSX } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Maximize2, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/format'
import type { Img2PdfItem } from '@/store/useImg2PdfStore'

export function SortableImageCard({
  item,
  index,
  onRotate,
  onRemove,
  onPreview
}: {
  item: Img2PdfItem
  index: number
  onRotate: (delta: number) => void
  onRemove: () => void
  onPreview: () => void
}): JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-line bg-panel',
        isDragging && 'z-10 border-accent/40 opacity-70'
      )}
    >
      <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden bg-workspace">
        <img
          src={item.url}
          alt={item.fileName}
          draggable={false}
          className="max-h-[92%] max-w-[92%] object-contain transition-transform duration-200"
          style={{ transform: `rotate(${item.rotation}deg)` }}
        />

        <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] tabular-nums text-white/85">
          {index + 1}
        </span>

        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="拖拽排序"
          className="absolute right-2 top-2 cursor-grab touch-none rounded-md bg-black/55 p-1 text-white/70 opacity-0 transition-opacity hover:bg-black/75 hover:text-white group-hover:opacity-100 active:cursor-grabbing"
        >
          <GripVertical size={13} />
        </button>

        <button
          type="button"
          onClick={onPreview}
          aria-label="预览大图"
          className="absolute bottom-2 right-2 rounded-md bg-black/55 p-1 text-white/70 opacity-0 transition-opacity hover:bg-black/75 hover:text-white group-hover:opacity-100"
        >
          <Maximize2 size={13} />
        </button>

        {item.rotation !== 0 && (
          <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white/70">
            {item.rotation}°
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 border-t border-line px-2 py-1.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] text-fg-dim" title={item.fileName}>
            {item.fileName}
          </p>
          <p className="text-[10px] text-fg-mute">{formatBytes(item.size)}</p>
        </div>

        <button
          type="button"
          aria-label="左旋 90 度"
          onClick={() => onRotate(-90)}
          className="rounded p-1 text-fg-mute transition-colors hover:bg-panel-2 hover:text-fg"
        >
          <RotateCcw size={12} />
        </button>
        <button
          type="button"
          aria-label="右旋 90 度"
          onClick={() => onRotate(90)}
          className="rounded p-1 text-fg-mute transition-colors hover:bg-panel-2 hover:text-fg"
        >
          <RotateCw size={12} />
        </button>
        <button
          type="button"
          aria-label="删除图片"
          onClick={onRemove}
          className="rounded p-1 text-fg-mute transition-colors hover:bg-danger/15 hover:text-danger"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  )
}
