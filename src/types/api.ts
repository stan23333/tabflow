import type { LibrarySnapshot, Playlist, ReadingPosition, Song, SongPatch } from './song'

export interface AppInfo {
  platform: string
  arch: string
  isMac: boolean
  appVersion: string
  versions: {
    electron: string
    chrome: string
    node: string
  }
}

export interface LibraryApi {
  /** 启动快照：优先返回索引库里的数据，扫描在后台继续。 */
  initial: () => Promise<LibrarySnapshot>
  /** 打开系统文件夹选择框，绑定并扫描所选目录。 */
  pickFolder: () => Promise<LibrarySnapshot | null>
  /** 重新扫描全部已绑定目录。 */
  refresh: () => Promise<LibrarySnapshot>
  /** 更新曲目元数据（不会改写源文件）。 */
  updateSong: (songId: string, patch: SongPatch) => Promise<Song>
  toggleFavorite: (songId: string, favorite: boolean) => Promise<Song>
  /** 记录一次打开/练习。 */
  recordOpen: (songId: string) => Promise<Song>
  /** 把旧版 localStorage 收藏一次性合并进索引库。 */
  migrateFavorites: (songIds: string[]) => Promise<void>
  /** 读取 ChordPro 文本（仅限已绑定目录）。 */
  readText: (filePath: string) => Promise<string>
  /** 读取 PDF 阅读位置（页码 / 滚动比例 / 缩放 / 单双页）。 */
  getReadingPosition: (songId: string) => Promise<ReadingPosition | null>
  saveReadingPosition: (songId: string, position: Omit<ReadingPosition, 'updatedAt'>) => Promise<void>
  /** 订阅索引变化（文件监听、抓取进度、元数据编辑）。返回取消订阅函数。 */
  onChanged: (callback: (snapshot: LibrarySnapshot) => void) => () => void
}

export interface PlaylistApi {
  create: (name: string) => Promise<Playlist>
  rename: (playlistId: string, name: string) => Promise<Playlist>
  remove: (playlistId: string) => Promise<void>
  reorder: (playlistId: string, songIds: string[]) => Promise<Playlist>
  addSong: (playlistId: string, songId: string) => Promise<Playlist>
  removeSong: (playlistId: string, songId: string) => Promise<Playlist>
}

export interface SystemApi {
  info: () => Promise<AppInfo>
  /** 在 Finder / 资源管理器中定位文件。 */
  reveal: (filePath: string) => Promise<void>
  /** 用系统默认浏览器打开 https 链接。 */
  openExternal: (url: string) => Promise<void>
}

export interface TabflowApi {
  library: LibraryApi
  playlists: PlaylistApi
  system: SystemApi
}
