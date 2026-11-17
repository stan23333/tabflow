import { useMemo, useState } from 'react'
import type { JSX } from 'react'
import { Music2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { extractChordNames, renderChordDiagram } from '@/lib/chord-diagrams'
import { useThemeStore } from '@/store/useThemeStore'

export function ChordDiagramBar({
  source,
  theme
}: {
  source: string
  theme?: 'dark' | 'light'
}): JSX.Element {
  const names = useMemo(() => extractChordNames(source), [source])
  const [positions, setPositions] = useState<Record<string, number>>({})
  const resolved = useThemeStore((state) => state.resolved)
  const diagramTheme = theme ?? resolved

  const diagrams = useMemo(
    () => names.map((name) => renderChordDiagram(name, positions[name] ?? 0, diagramTheme)),
    [names, positions, diagramTheme]
  )

  return (
    <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
      {names.length === 0 && (
        <p className="px-1 py-3 text-[10.5px] text-fg-mute">还没有和弦，插入 [Am] 后这里会显示指法图。</p>
      )}

      {diagrams.map((diagram, index) => {
        const name = names[index]

        if (!diagram) {
          return (
            <div
              key={name}
              className="flex w-[88px] shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-line-strong/70 bg-panel-2/40 px-2 py-3"
            >
              <Music2 size={14} className="text-fg-mute" />
              <span className="mt-1 font-mono text-[11px] text-fg-dim">{name}</span>
              <span className="text-[9px] text-fg-mute">无指法</span>
            </div>
          )
        }

        return (
          <button
            key={name}
            type="button"
            onClick={() =>
              setPositions((current) => ({
                ...current,
                [name]: (current[name] ?? 0) + 1
              }))
            }
            title={diagram.positionCount > 1 ? '点击切换把位' : name}
            className={cn(
              'group flex w-[88px] shrink-0 flex-col items-center rounded-lg border border-line bg-panel-2 px-1.5 py-1.5 transition-colors',
              'hover:border-accent/35 hover:bg-panel-3'
            )}
          >
            <div
              className="flex h-[88px] w-full items-center justify-center [&_svg]:h-full [&_svg]:w-auto"
              dangerouslySetInnerHTML={{ __html: diagram.svg }}
            />
            <span className="mt-0.5 font-mono text-[11px] font-medium text-fg-dim group-hover:text-fg">
              {name}
            </span>
            <span className="text-[9px] text-fg-mute">
              {diagram.positionIndex + 1}/{diagram.positionCount}
            </span>
          </button>
        )
      })}
    </div>
  )
}
