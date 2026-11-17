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

/** PDF 阅读位置，存在索引库 settings 里。 */
export interface ReadingPosition {
  page: number
  /** 滚动位置占「可滚动高度」的比例，换缩放后仍能恢复。 */
  ratio: number
  scale: number
  mode: 'single' | 'dual'
  /** 缩放方式；旧数据没有该字段时按「适应页面」恢复。 */
  fit?: 'width' | 'page' | 'custom'
  updatedAt: number
}

export type LibraryFilter = 'all' | 'recent' | 'favorite' | 'playlist'
export type TypeFilter = 'all' | SongSourceType
export type SortKey = 'title' | 'updated' | 'recent'
