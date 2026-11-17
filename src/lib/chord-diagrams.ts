import guitarChords from '@tombatossals/chords-db/lib/guitar.json'
import { FretLabelFormat, FretLabelPosition, SVGuitarChord } from 'svguitar'
import type { Finger } from 'svguitar'

interface ChordPosition {
  frets: number[]
  fingers: number[]
  baseFret: number
  barres: number[]
}

interface ChordEntry {
  key: string
  suffix: string
  positions: ChordPosition[]
}

interface ChordDatabase {
  chords: Record<string, ChordEntry[]>
}

const database = guitarChords as unknown as ChordDatabase

const ROOT_ALIASES: Record<string, string> = {
  'C#': 'Csharp',
  Db: 'Csharp',
  'D#': 'Eb',
  Eb: 'Eb',
  'F#': 'Fsharp',
  Gb: 'Fsharp',
  'G#': 'Ab',
  Ab: 'Ab',
  'A#': 'Bb',
  Bb: 'Bb'
}

const SUFFIX_ALIASES: Record<string, string> = {
  '': 'major',
  maj: 'major',
  major: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  minor: 'minor',
  mi: 'minor',
  '°': 'dim',
  dim: 'dim',
  o: 'dim',
  '°7': 'dim7',
  dim7: 'dim7',
  ø: 'm7b5',
  'ø7': 'm7b5',
  '+': 'aug',
  aug: 'aug',
  sus: 'sus4',
  sus4: 'sus4',
  sus2: 'sus2',
  dom7: '7',
  '7sus': '7sus4',
  m7b5: 'm7b5',
  mmaj7: 'mmaj7',
  add: 'add9'
}

export interface ChordLookup {
  display: string
  positions: ChordPosition[]
}

function parseChordName(name: string): { root: string; suffix: string } | null {
  const trimmed = name.trim().replace(/^\(|\)$/g, '')
  if (!trimmed || /^N\.?C\.?$/i.test(trimmed)) return null

  const withoutBass = trimmed.split('/')[0]
  const match = /^([A-Ga-g])([#b♯♭]?)(.*)$/.exec(withoutBass)
  if (!match) return null

  const root = `${match[1].toUpperCase()}${match[2].replace('♯', '#').replace('♭', 'b')}`
  const rawSuffix = match[3].replace(/\s+/g, '')
  const lower = rawSuffix.toLowerCase()

  let suffix = SUFFIX_ALIASES[lower] ?? lower
  if (rawSuffix.startsWith('M') && !lower.startsWith('maj')) {
    suffix = `maj${lower.slice(1)}`
  }

  return { root: ROOT_ALIASES[root] ?? root, suffix }
}

export function lookupChord(name: string): ChordLookup | null {
  const parsed = parseChordName(name)
  if (!parsed) return null

  const entries = database.chords[parsed.root]
  if (!entries?.length) return null

  let entry = entries.find((item) => item.suffix === parsed.suffix)
  if (!entry) {
    entry =
      entries.find((item) => item.suffix === (parsed.suffix.startsWith('m') ? 'minor' : 'major')) ??
      entries.find((item) => item.suffix === 'major')
  }

  if (!entry?.positions?.length) return null
  return { display: name.trim(), positions: entry.positions }
}

function barresFor(position: ChordPosition): Array<{ fromString: number; toString: number; fret: number }> {
  const barres: Array<{ fromString: number; toString: number; fret: number }> = []
  const stringCount = position.frets.length

  for (const fret of position.barres) {
    const strings = position.fingers
      .map((finger, index) => ({ finger, index }))
      .filter((item) => item.finger === 1 && position.frets[item.index] === fret)
      // svguitar 的弦号是 1 = 高音 E（最右），chords-db 数组是 0 = 低音 E，需要翻转。
      .map((item) => stringCount - item.index)

    if (strings.length >= 2) {
      // svguitar 从 fromString 向右画横按条；弦号大（低音）在左，所以 from 取最大值。
      barres.push({ fromString: Math.max(...strings), toString: Math.min(...strings), fret })
    }
  }

  return barres
}

export interface RenderedDiagram {
  display: string
  svg: string
  positionIndex: number
  positionCount: number
}

export function renderChordDiagram(
  name: string,
  positionIndex = 0,
  theme: 'dark' | 'light' = 'dark'
): RenderedDiagram | null {
  const lookup = lookupChord(name)
  if (!lookup) return null

  const index = ((positionIndex % lookup.positions.length) + lookup.positions.length) % lookup.positions.length
  const position = lookup.positions[index]
  if (!position) return null

  const fingers: Finger[] = []
  const stringCount = position.frets.length
  position.frets.forEach((fret, indexInArray) => {
    // svguitar: string 1 是最右的高音 E；chords-db: index 0 是最左的低音 E。
    const string = stringCount - indexInArray
    if (fret === -1) {
      fingers.push([string, 'x'])
    } else if (fret === 0) {
      fingers.push([string, 0])
    } else {
      fingers.push([string, fret])
    }
  })

  const container = document.createElement('div')
  try {
    new SVGuitarChord(container)
      .configure({
        strings: 6,
        frets: 4,
        position: position.baseFret,
        color: theme === 'dark' ? '#c9ccd6' : '#3c434f',
        backgroundColor: 'transparent',
        fingerColor: theme === 'dark' ? '#e3ac70' : '#b0742c',
        fingerTextColor: theme === 'dark' ? '#231910' : '#ffffff',
        fretLabelColor: theme === 'dark' ? '#8e96a3' : '#6b7280',
        tuningsColor: theme === 'dark' ? '#6f7788' : '#7b8290',
        fretColor: theme === 'dark' ? '#3a404b' : '#cfc8ba',
        stringColor: theme === 'dark' ? '#5a6270' : '#b0a99c',
        fretLabelFormat: FretLabelFormat.NUMBER,
        fretLabelPosition: FretLabelPosition.LEFT,
        fretLabelFontSize: 64,
        emptyStringIndicatorSize: 0.8,
        fingerSize: 0.7
      })
      .chord({
        fingers,
        barres: barresFor(position),
        position: position.baseFret
      })
      .draw()

    const svg = container.querySelector('svg')
    if (!svg) return null

    // svguitar 在没有空弦 / 闷弦标记时会省掉顶部一行：
    // 横按和弦（F、Fm、Bm…）的 viewBox 变成 400×318，其它和弦是 400×369.2，
    // 放进同一张卡片后会显得更小、位置更靠上。统一补成同样的高度。
    const DIAGRAM_VIEWBOX_HEIGHT = 369.2
    const box = svg.viewBox?.baseVal
    if (box && box.height > 0 && Math.abs(box.height - DIAGRAM_VIEWBOX_HEIGHT) > 0.5) {
      const width = box.width
      const offset = DIAGRAM_VIEWBOX_HEIGHT - box.height
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      group.setAttribute('transform', `translate(0, ${offset})`)
      const background = svg.firstElementChild
      const children = Array.from(svg.children).filter((child) => child !== background)
      for (const child of children) group.appendChild(child)
      svg.appendChild(group)
      svg.setAttribute('viewBox', `0 0 ${width} ${DIAGRAM_VIEWBOX_HEIGHT}`)
    }

    // 横按条默认向两侧各多出 1/4 弦距，看起来会"戳出"网格；裁到首尾弦线上。
    const barreRects = Array.from(svg.querySelectorAll('rect')).filter((rect) =>
      (rect.getAttribute('class') ?? '').includes('barre')
    )
    if (barreRects.length > 0) {
      const verticalXs = Array.from(svg.querySelectorAll('line'))
        .filter((line) => {
          const x1 = Number(line.getAttribute('x1'))
          const x2 = Number(line.getAttribute('x2'))
          const y1 = Number(line.getAttribute('y1'))
          const y2 = Number(line.getAttribute('y2'))
          return (
            Number.isFinite(x1) &&
            Number.isFinite(x2) &&
            Number.isFinite(y1) &&
            Number.isFinite(y2) &&
            Math.abs(x1 - x2) < 0.5 &&
            Math.abs(y2 - y1) > 1
          )
        })
        .map((line) => Number(line.getAttribute('x1')))
      if (verticalXs.length >= 2) {
        const minX = Math.min(...verticalXs)
        const maxX = Math.max(...verticalXs)
        for (const rect of barreRects) {
          const x = Number(rect.getAttribute('x'))
          const rectWidth = Number(rect.getAttribute('width'))
          if (!Number.isFinite(x) || !Number.isFinite(rectWidth)) continue
          const left = Math.max(x, minX)
          const right = Math.min(x + rectWidth, maxX)
          if (right <= left) continue

          // 再收拢到实际压住的弦中心，避免横按条比弦距多出 1/4。
          const centers = verticalXs.filter((value) => value >= left - 0.5 && value <= right + 0.5)
          if (centers.length >= 2) {
            const centerLeft = Math.min(...centers)
            const centerRight = Math.max(...centers)
            rect.setAttribute('x', String(centerLeft))
            rect.setAttribute('width', String(centerRight - centerLeft))
          } else {
            rect.setAttribute('x', String(left))
            rect.setAttribute('width', String(right - left))
          }

          // 横按不在第 1 品、且整张图仍从第 1 品起时，在左侧补一个品位小数字。
          const fretMatch = /barre-fret-(\d+)/.exec(rect.getAttribute('class') ?? '')
          const relativeFret = fretMatch ? Number(fretMatch[1]) : 0
          const absoluteFret = position.baseFret + relativeFret
          if (position.baseFret === 1 && absoluteFret > 1) {
            const label = document.createElementNS('http://www.w3.org/2000/svg', 'text')
            const rectY = Number(rect.getAttribute('y'))
            const rectHeight = Number(rect.getAttribute('height'))
            label.setAttribute('x', String(minX - 12))
            label.setAttribute('y', String(rectY + rectHeight / 2 + 10))
            label.setAttribute('text-anchor', 'end')
            label.setAttribute(
              'font-family',
              'Arial, "Helvetica Neue", Helvetica, sans-serif'
            )
            label.setAttribute('font-size', '52')
            label.setAttribute('fill', theme === 'dark' ? '#c9ccd6' : '#3c434f')
            label.setAttribute('class', 'barre-fret-label')
            label.textContent = String(absoluteFret)
            svg.appendChild(label)
          }
        }
      }
    }

    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', `${name} chord diagram`)

    return {
      display: lookup.display,
      svg: svg.outerHTML,
      positionIndex: index,
      positionCount: lookup.positions.length
    }
  } catch (error) {
    console.error('[tabflow] 和弦图渲染失败', name, error)
    return null
  }
}

/** 从 ChordPro 文本里提取唯一和弦名（保留显示写法）。 */
export function extractChordNames(source: string, limit = 24): string[] {
  const names = new Set<string>()
  for (const match of source.matchAll(/\[([^\]]+)\]/g)) {
    const name = match[1].trim()
    if (!name || /^N\.?C\.?$/i.test(name)) continue
    if (!/^[A-G]/.test(name)) continue
    names.add(name)
    if (names.size >= limit) break
  }
  return [...names]
}
