import guitarChords from '@tombatossals/chords-db/lib/guitar.json'
import { FretLabelFormat, SVGuitarChord } from 'svguitar'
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

  for (const fret of position.barres) {
    const strings = position.fingers
      .map((finger, index) => ({ finger, index }))
      .filter((item) => item.finger === 1 && position.frets[item.index] === fret)
      .map((item) => item.index + 1)

    if (strings.length >= 2) {
      barres.push({ fromString: Math.min(...strings), toString: Math.max(...strings), fret })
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
  position.frets.forEach((fret, indexInArray) => {
    const string = indexInArray + 1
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
        color: theme === 'dark' ? '#c9ccd6' : '#20242c',
        backgroundColor: theme === 'dark' ? 'transparent' : '#ffffff',
        fingerColor: theme === 'dark' ? '#e3ac70' : '#b45309',
        fingerTextColor: theme === 'dark' ? '#231910' : '#ffffff',
        fretLabelColor: theme === 'dark' ? '#8e96a3' : '#5a6270',
        tuningsColor: theme === 'dark' ? '#6f7788' : '#6b7280',
        fretColor: theme === 'dark' ? '#3a404b' : '#9ca3af',
        stringColor: theme === 'dark' ? '#5a6270' : '#6b7280',
        fretLabelFormat: FretLabelFormat.NUMBER,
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
