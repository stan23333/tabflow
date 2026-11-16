export type SongSourceType = 'chordpro' | 'pdf' | 'image'

export interface Song {
  id: string
  filePath: string
  fileName: string
  sourceType: SongSourceType
  title: string
  artist: string
  key: string
  capo: number
  bpm: number | null
  tags: string[]
  favorite: boolean
  fileSize: number
  updatedAt: number
  isSample: boolean
}

export interface LibraryScanResult {
  folder: string
  songs: Song[]
  scannedAt: number
  skippedCount: number
  isSample: boolean
}

export type LibraryFilter = 'all' | 'recent' | 'favorite'
export type TypeFilter = 'all' | SongSourceType
export type SortKey = 'title' | 'updated'
