import type { JSX } from 'react'
import { FolderOpen, ShieldCheck } from 'lucide-react'
import { baseName } from '@/lib/format'
import { useLibraryStore } from '@/store/useLibraryStore'

const IS_MAC = navigator.userAgent.includes('Macintosh')

export function TitleBar(): JSX.Element {
  const folder = useLibraryStore((state) => state.folder)
  const isSample = useLibraryStore((state) => state.isSample)

  const folderLabel = folder ? baseName(folder) : '尚未绑定曲库'

  return (
    <header
      className="drag-region flex h-[46px] shrink-0 items-center gap-3 border-b border-line bg-ink px-4"
      style={{
        paddingLeft: IS_MAC ? 92 : 16,
        paddingRight: IS_MAC ? 16 : 150
      }}
    >
      <div className="flex items-center gap-2.5">
        <div className="grid h-6 w-6 place-items-center rounded-[7px] bg-gradient-to-br from-accent-strong to-[#b87f45] text-[11px] font-bold text-[#231910] shadow-[0_1px_0_rgba(255,255,255,0.18)_inset]">
          T
        </div>
        <span className="text-[13px] font-semibold tracking-[0.02em] text-fg">TabFlow</span>
        <span className="rounded-full border border-line bg-panel-2 px-1.5 py-px text-[10px] text-fg-mute">
          demo
        </span>
      </div>

      <div className="h-4 w-px shrink-0 bg-line" />

      <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-fg-mute">
        <FolderOpen size={12} className="shrink-0" />
        <span className="truncate" style={{ maxWidth: 380 }} title={folder ?? undefined}>
          {folderLabel}
        </span>
        {isSample && (
          <span className="shrink-0 rounded border border-accent/25 bg-accent-soft/60 px-1.5 py-px text-[10px] text-accent">
            示例曲库
          </span>
        )}
      </div>

      <div className="no-drag ml-auto flex items-center gap-3">
        <span className="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-mute">
          <ShieldCheck size={12} className="text-ok/80" />
          本地优先 · 数据不出机
        </span>
      </div>
    </header>
  )
}
