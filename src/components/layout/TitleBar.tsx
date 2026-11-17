import type { JSX } from 'react'
import { FolderOpen, Monitor, Moon, Sun } from 'lucide-react'
import appIcon from '@/assets/app-icon.png'
import { baseName } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useThemeStore } from '@/store/useThemeStore'
import type { ThemePreference } from '@/types/theme'

const IS_MAC = navigator.userAgent.includes('Macintosh')

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; Icon: typeof Sun }> = [
  { value: 'system', label: '跟随系统', Icon: Monitor },
  { value: 'light', label: '浅色', Icon: Sun },
  { value: 'dark', label: '深色', Icon: Moon }
]

export function TitleBar(): JSX.Element {
  const folder = useLibraryStore((state) => state.folder)
  const isSample = useLibraryStore((state) => state.isSample)
  const preference = useThemeStore((state) => state.preference)
  const setPreference = useThemeStore((state) => state.setPreference)

  const folderLabel = folder ? baseName(folder) : '尚未绑定曲库'

  return (
    <header
      className="drag-region flex h-[48px] shrink-0 items-center gap-3 border-b border-line bg-ink px-4"
      style={{
        paddingLeft: IS_MAC ? 92 : 16,
        paddingRight: IS_MAC ? 16 : 150
      }}
    >
      <div className="flex items-center gap-2.5">
        <img
          src={appIcon}
          alt="TabFlow"
          draggable={false}
          className="h-7 w-7 shrink-0 rounded-[7px] shadow-[0_1px_0_rgba(255,255,255,0.18)_inset]"
        />
        <span className="text-[14px] font-semibold tracking-[0.02em] text-fg">TabFlow</span>
        <span className="rounded-full border border-line bg-panel-2 px-1.5 py-px text-[11px] text-fg-mute">
          demo
        </span>
      </div>

      <div className="h-4 w-px shrink-0 bg-line" />

      <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-fg-mute">
        <FolderOpen size={12} className="shrink-0" />
        <span className="truncate" style={{ maxWidth: 380 }} title={folder ?? undefined}>
          {folderLabel}
        </span>
        {isSample && (
          <span className="shrink-0 rounded border border-accent/25 bg-accent-soft/60 px-1.5 py-px text-[11px] text-accent">
            示例曲库
          </span>
        )}
      </div>

      <div className="no-drag ml-auto flex items-center gap-0.5 rounded-lg border border-line bg-panel-2 p-0.5">
        {THEME_OPTIONS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => void setPreference(value)}
            className={cn(
              'grid h-6 w-6 place-items-center rounded transition-colors',
              preference === value
                ? 'bg-panel-3 text-fg'
                : 'text-fg-mute hover:bg-panel-3/60 hover:text-fg'
            )}
          >
            <Icon size={12} />
          </button>
        ))}
      </div>
    </header>
  )
}
