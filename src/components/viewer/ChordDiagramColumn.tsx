import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import { extractChordNames, renderChordDiagram } from '@/lib/chord-diagrams'
import { useThemeStore } from '@/store/useThemeStore'
import { cn } from '@/lib/cn'

const COLUMNS_KEY = 'tabflow.chordpro.diagramColumns'

function readColumns(): 2 | 3 {
  try {
    return window.localStorage.getItem(COLUMNS_KEY) === '2' ? 2 : 3
  } catch {
    return 3
  }
}

/**
 * 紧凑阅读模式右侧的指法图区：按出现顺序排列，可选 2 / 3 列。
 * 不放进 A4 纸张，也不做内部滚动条，随页面一起滚动。
 */
export function ChordDiagramColumn({ source }: { source: string }): JSX.Element {
  const resolved = useThemeStore((state) => state.resolved)
  const [columns, setColumns] = useState<2 | 3>(readColumns)

  useEffect(() => {
    try {
      window.localStorage.setItem(COLUMNS_KEY, String(columns))
    } catch {
      // 忽略：仅本会话生效。
    }
  }, [columns])

  const diagrams = useMemo(() => {
    return extractChordNames(source, 16).map((name) => ({
      name,
      svg: renderChordDiagram(name, 0, resolved)?.svg ?? null
    }))
  }, [source, resolved])

  return (
    <aside className={cn('shrink-0', columns === 3 ? 'w-[190px] xl:w-[252px]' : 'w-[156px] xl:w-[196px]')}>
      <div className="rounded-xl border border-line bg-panel-2/30 p-1.5">
        <div className="mb-1 flex items-center justify-between px-0.5">
          <span className="text-[10px] uppercase tracking-[0.12em] text-fg-mute">指法</span>
          <span className="flex items-center gap-0.5 rounded border border-line bg-panel p-0.5">
            {([2, 3] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setColumns(value)}
                title={`每行 ${value} 个`}
                className={cn(
                  'rounded px-1 text-[9.5px] leading-4 transition-colors',
                  columns === value ? 'bg-panel-3 text-fg' : 'text-fg-mute hover:text-fg'
                )}
              >
                {value}
              </button>
            ))}
          </span>
        </div>

        {diagrams.length === 0 && (
          <p className="px-1 py-4 text-center text-[10.5px] leading-relaxed text-fg-mute">
            暂无和弦
          </p>
        )}

        <div className={cn('grid gap-1.5', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {diagrams.map((item) => (
            <div
              key={item.name}
              className="flex flex-col items-center rounded-lg border border-line/60 px-1 py-1.5"
            >
              {item.svg ? (
                <div
                  className="w-full [&_svg]:h-auto [&_svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: item.svg }}
                />
              ) : (
                <div
                  className={cn(
                    'grid w-full place-items-center text-[10px] text-fg-mute',
                    columns === 3 ? 'h-[64px]' : 'h-[84px]'
                  )}
                >
                  无指法
                </div>
              )}
              <span className="mt-0.5 font-mono text-[11.5px] text-fg-dim">{item.name}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}
