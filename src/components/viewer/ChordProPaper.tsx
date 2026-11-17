import { useMemo } from 'react'
import type { JSX } from 'react'
import { ChordProPreview } from '@/components/viewer/ChordProPreview'
import { extractChordNames, renderChordDiagram } from '@/lib/chord-diagrams'
import { useThemeStore } from '@/store/useThemeStore'
import type { Song } from '@/types/song'

/**
 * A4 纸张式阅读：标题、指法图、谱面排在一张纸上，和 PDF 阅读器的纸张观感一致。
 * 内容超过一屏时纸张向下延伸（不做硬分页，避免截断歌词）。
 */
export function ChordProPaper({ song, source }: { song: Song; source: string }): JSX.Element {
  const resolved = useThemeStore((state) => state.resolved)

  const diagrams = useMemo(() => {
    return extractChordNames(source, 12).map((name) => ({
      name,
      svg: renderChordDiagram(name, 0, resolved)?.svg ?? null
    }))
  }, [source, resolved])

  return (
    <div className="flex justify-center px-6 py-8">
      <article
        className="w-full max-w-[794px] rounded-[3px] border border-line bg-paper px-[52px] py-[46px] shadow-[0_26px_60px_-34px_var(--shadow-strong)]"
        style={{ minHeight: 1040 }}
      >
        <header className="border-b border-line/70 pb-3.5">
          <h2 className="text-[25px] font-semibold leading-tight tracking-[-0.01em] text-fg">
            {song.title}
          </h2>
          <p className="mt-1.5 text-[13px] text-fg-dim">
            {song.artist}
            {song.key ? ` · 原调 ${song.key}` : ''}
            {song.capo > 0 ? ` · Capo ${song.capo}` : ''}
            {song.bpm ? ` · ${song.bpm} BPM` : ''}
          </p>
        </header>

        {diagrams.some((item) => item.svg) && (
          <div className="flex flex-wrap items-start gap-3.5 border-b border-line/60 py-4">
            {diagrams.map((item) =>
              item.svg ? (
                <div key={item.name} className="flex w-[64px] flex-col items-center">
                  <div
                    className="h-[70px] w-full [&_svg]:h-full [&_svg]:w-auto"
                    dangerouslySetInnerHTML={{ __html: item.svg }}
                  />
                  <span className="mt-0.5 font-mono text-[12px] text-fg-dim">{item.name}</span>
                </div>
              ) : null
            )}
          </div>
        )}

        <div className="pt-4">
          <ChordProPreview source={source} variant="paper" />
        </div>
      </article>
    </div>
  )
}
