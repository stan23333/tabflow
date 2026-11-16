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
  addedAt: number
  isSample: boolean
  lastOpenedAt: number | null
  practiceCount: number
  missing: boolean
}

/** 元数据抽屉提交的可编辑字段。 */
export interface SongPatch {
  title?: string
  artist?: string
  key?: string
  capo?: number
  bpm?: number | null
  tags?: string[]
  favorite?: boolean
}

export interface LibraryRoot {
  id: string
  path: string
  isSample: boolean
  addedAt: number
  lastScanAt: number
}

export interface Playlist {
  id: string
  name: string
  songIds: string[]
  createdAt: number
  updatedAt: number
}

export interface LibrarySnapshot {
  songs: Song[]
  roots: LibraryRoot[]
  playlists: Playlist[]
  scanning: boolean
  favoritesMigrationPending: boolean
  lastScanAt: number
}

export type LibraryFilter = 'all' | 'recent' | 'favorite' | 'playlist'
export type TypeFilter = 'all' | SongSourceType
export type SortKey = 'title' | 'updated' | 'recent'
