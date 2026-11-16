import { useMemo } from 'react'
import type { JSX } from 'react'

interface ChordNode {
  chord: string
  text: string
}

type Block =
  | { kind: 'blank' }
  | { kind: 'comment'; text: string }
  | { kind: 'lyric'; nodes: ChordNode[] }

const DIRECTIVE_PATTERN = /^\{\s*([a-zA-Z_]+)\s*:\s*([^}]*)\}\s*$/
const COMMENT_KEYS = new Set(['comment', 'c', 'section', 'start_of_verse', 'start_of_chorus'])

function parseChordLine(line: string): ChordNode[] {
  const re = /\[([^\]]*)\]/g
  const matches = [...line.matchAll(re)]
  if (matches.length === 0) return [{ chord: '', text: line }]

  const nodes: ChordNode[] = []
  const leading = line.slice(0, matches[0].index)
  if (leading) nodes.push({ chord: '', text: leading })

  matches.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? line.length) : line.length
    nodes.push({ chord: match[1], text: line.slice(start, end) })
  })

  return nodes
}

export function parseChordProPreview(source: string): Block[] {
  const blocks: Block[] = []

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, '')
    if (!line.trim()) {
      if (blocks[blocks.length - 1]?.kind !== 'blank') {
        blocks.push({ kind: 'blank' })
      }
      continue
    }

    const directive = line.match(DIRECTIVE_PATTERN)
    if (directive) {
      const key = directive[1].toLowerCase()
      if (COMMENT_KEYS.has(key) && directive[2].trim()) {
        blocks.push({ kind: 'comment', text: directive[2].trim() })
      }
      continue
    }

    blocks.push({ kind: 'lyric', nodes: parseChordLine(line) })
  }

  return blocks
}

export function ChordProPreview({ source }: { source: string }): JSX.Element {
  const blocks = useMemo(() => parseChordProPreview(source), [source])

  return (
    <div className="space-y-[9px]">
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'blank') {
          return <div key={blockIndex} className="h-2" />
        }

        if (block.kind === 'comment') {
          return (
            <div key={blockIndex} className="pt-2 text-[11px] tracking-wide text-accent/85">
              {block.text}
            </div>
          )
        }

        // 纯和弦行（如 [C] [G] [Am]）压缩成一行，避免整行歌词留白造成的空档。
        const chordOnly = block.nodes.every((node) => node.text.trim() === '')
        if (chordOnly) {
          return (
            <div key={blockIndex} className="flex flex-wrap items-center gap-x-2.5 py-px">
              {block.nodes
                .filter((node) => node.chord)
                .map((node, nodeIndex) => (
                  <span key={nodeIndex} className="font-mono text-[11px] font-medium text-accent">
                    {node.chord}
                  </span>
                ))}
            </div>
          )
        }

        return (
          <div key={blockIndex} className="flex flex-wrap items-end">
            {block.nodes.map((node, nodeIndex) => (
              <span key={nodeIndex} className="inline-flex flex-col">
                <span className="h-[17px] whitespace-pre pr-1.5 font-mono text-[11px] font-medium leading-[17px] text-accent">
                  {node.chord || '\u00A0'}
                </span>
                <span className="whitespace-pre pr-1.5 text-[14px] leading-[22px] text-fg">
                  {node.text || (node.chord ? '\u00A0' : '')}
                </span>
              </span>
            ))}
          </div>
        )
      })}
    </div>
  )
}
