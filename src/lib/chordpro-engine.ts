import { ChordProFormatter, ChordProParser, Key } from 'chordsheetjs'

export function transposeChordPro(source: string, delta: number): string {
  if (delta === 0) return source
  try {
    const parsed = new ChordProParser().parse(source)
    return new ChordProFormatter().format(parsed.transpose(delta))
  } catch {
    return source
  }
}

export function transposedKey(source: string, delta: number): string {
  try {
    const parsed = new ChordProParser().parse(source)
    const raw = parsed.metadata.getSingleMetadataValue('key')
    if (typeof raw !== 'string' || !raw.trim()) return ''
    const key = Key.parse(raw.trim())
    if (!key) return ''
    return delta === 0 ? raw.trim() : key.transpose(delta).toString()
  } catch {
    return ''
  }
}
