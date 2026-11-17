import { useMemo } from 'react'
import type { JSX } from 'react'

interface ChordNode {
  chord: string
  text: string
}

type Block =
  | { kind: 'blank' }
  | { kind: 'comment'; text: string }
  | { kind: 'modulation'; text: string }
  | { kind: 'lyric'; nodes: ChordNode[] }

const DIRECTIVE_PATTERN = /^\{\s*([a-zA-Z_]+)\s*:\s*([^}]*)\}\s*$/
const PLAIN_KEY_PATTERN = /^(?:key|keys?|调|调性|转调)\s*[:：]\s*([A-Ga-g][#b]?(?:m|maj|min)?)$/i
const COMMENT_KEYS = new Set(['comment', 'c', 'section', 'start_of_verse', 'start_of_chorus'])
const KEY_KEYS = new Set(['key', 'new_key', 'newkey'])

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
  let sawChord = false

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
      const value = directive[2].trim()
      if (COMMENT_KEYS.has(key) && value) {
        blocks.push({ kind: 'comment', text: value })
        continue
      }
      // 曲中调性变化：第一个 {key} 是元数据，出现在和弦之后才是转调标记。
      if (KEY_KEYS.has(key) && value && sawChord) {
        blocks.push({ kind: 'modulation', text: value })
      }
      continue
    }

    // 很多谱（如 chord4）把转调写成纯文本「Key: C」。
    const plainKey = line.match(PLAIN_KEY_PATTERN)
    if (plainKey && sawChord) {
      blocks.push({ kind: 'modulation', text: plainKey[1] })
      continue
    }

    const nodes = parseChordLine(line)
    if (nodes.some((node) => node.chord)) sawChord = true
    blocks.push({ kind: 'lyric', nodes })
  }

  return blocks
}

export function ChordProPreview({
  source,
  variant = 'compact'
}: {
  source: string
  variant?: 'compact' | 'paper'
}): JSX.Element {
  const blocks = useMemo(() => parseChordProPreview(source), [source])
  const paper = variant === 'paper'

  return (
    <div className={paper ? 'space-y-[11px]' : 'space-y-[9px]'}>
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'blank') {
          return <div key={blockIndex} className={paper ? 'h-2.5' : 'h-2'} />
        }

        if (block.kind === 'comment') {
          return (
            <div
              key={blockIndex}
              className={
                paper
                  ? 'pt-3 text-[13px] tracking-wide text-accent'
                  : 'pt-2 text-[12px] tracking-wide text-accent/85'
              }
            >
              {block.text}
            </div>
          )
        }

        if (block.kind === 'modulation') {
          return (
            <div key={blockIndex} className="flex items-center gap-3 py-1.5">
              <span className="h-px flex-1 bg-line" />
              <span
                className={
                  paper
                    ? 'font-mono text-[12px] tracking-wide text-accent'
                    : 'font-mono text-[11px] tracking-wide text-accent/85'
                }
              >
                转调 → {block.text}
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>
          )
        }

        // 纯和弦行（如 [C] [G] [Am]）压缩成一行，避免整行歌词留白造成的空档。
        const chordOnly = block.nodes.every((node) => node.text.trim() === '')
        if (chordOnly) {
          return (
            <div
              key={blockIndex}
              className={
                paper
                  ? 'flex flex-wrap items-center gap-x-3 py-0.5'
                  : 'flex flex-wrap items-center gap-x-2.5 py-px'
              }
            >
              {block.nodes
                .filter((node) => node.chord)
                .map((node, nodeIndex) => (
                  <span
                    key={nodeIndex}
                    className={
                      paper
                        ? 'font-mono text-[13px] font-medium text-accent'
                        : 'font-mono text-[12px] font-medium text-accent'
                    }
                  >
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
                <span
                  className={
                    paper
                      ? 'h-[20px] whitespace-pre pr-1.5 font-mono text-[12.5px] font-medium leading-[20px] text-accent'
                      : 'h-[19px] whitespace-pre pr-1.5 font-mono text-[12px] font-medium leading-[19px] text-accent'
                  }
                >
                  {node.chord || '\u00A0'}
                </span>
                <span
                  className={
                    paper
                      ? 'whitespace-pre pr-1.5 text-[16px] leading-[26px] text-fg'
                      : 'whitespace-pre pr-1.5 text-[15px] leading-[24px] text-fg'
                  }
                >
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
