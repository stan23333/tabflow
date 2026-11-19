import type { LibrarySnapshot, Playlist, ReadingPosition, Song, SongPatch } from './song'
import type { ActivePractice, PracticeDayDetail, PracticeStats } from './practice'
import type { ResolvedTheme, ThemePreference } from './theme'

export interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
}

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

export interface CreateChordProInput {
  title: string
  content: string
}

export interface CreateChordProResult {
  filePath: string
  /** 已入库时为新曲目 id；目标不在曲库目录内时为 null。 */
  songId: string | null
  indexed: boolean
}

export interface LibraryApi {
  /** 启动快照：优先返回索引库里的数据，扫描在后台继续。 */
  initial: () => Promise<LibrarySnapshot>
  /** 打开系统文件夹选择框，绑定并扫描所选目录。 */
  pickFolder: () => Promise<LibrarySnapshot | null>
  /** 重新扫描全部已绑定目录。 */
  refresh: () => Promise<LibrarySnapshot>
  /** 解绑目录：只移除索引，不删除磁盘文件。 */
  removeRoot: (rootId: string) => Promise<LibrarySnapshot>
  /** 只重扫某个目录。 */
  rescanRoot: (rootId: string) => Promise<LibrarySnapshot>
  /** 删除曲目：文件移到系统回收站，并从索引与歌单移除。 */
  trashSongs: (songIds: string[]) => Promise<{
    snapshot: LibrarySnapshot
    removed: number
    failed: Array<{ fileName: string; message: string }>
  }>
  /** 重命名曲目：可改显示名与文件名，id 不变。 */
  renameSong: (
    songId: string,
    input: { title?: string; fileName?: string }
  ) => Promise<LibrarySnapshot>
  /** 重命名曲库目录（同步更新索引与监听）。 */
  renameRoot: (rootId: string, name: string) => Promise<LibrarySnapshot>
  /** 更新曲目元数据（不会改写源文件）。 */
  updateSong: (songId: string, patch: SongPatch) => Promise<Song>
  toggleFavorite: (songId: string, favorite: boolean) => Promise<Song>
  /** 记录一次打开/练习。 */
  recordOpen: (songId: string) => Promise<Song>
  /** 把旧版 localStorage 收藏一次性合并进索引库。 */
  migrateFavorites: (songIds: string[]) => Promise<void>
  /** 读取 ChordPro 文本（仅限已绑定目录）。 */
  readText: (filePath: string) => Promise<string>
  /** 写回 ChordPro 源文件，保留 CRLF/BOM。 */
  writeText: (filePath: string, content: string) => Promise<{ savedAt: number }>
  /** 另存为；path 由系统保存框选择。 */
  saveTextAs: (sourcePath: string, content: string) => Promise<{ filePath: string; indexed: boolean } | null>
  /** 新建曲谱：系统保存框选位置，写入后立即入库。 */
  createText: (input: CreateChordProInput) => Promise<CreateChordProResult | null>
  /** 读取 PDF 阅读位置（页码 / 滚动比例 / 缩放 / 单双页）。 */
  getReadingPosition: (songId: string) => Promise<ReadingPosition | null>
  saveReadingPosition: (songId: string, position: Omit<ReadingPosition, 'updatedAt'>) => Promise<void>
  /** 订阅索引变化（文件监听、抓取进度、元数据编辑）。返回取消订阅函数。 */
  onChanged: (callback: (snapshot: LibrarySnapshot) => void) => () => void
}

export interface PdfExportInput {
  html: string
  suggestedName: string
  /** 自动化/快速导出时可直接指定路径，必须位于已绑定曲库内。 */
  targetPath?: string
}

export interface PdfApi {
  exportChordPro: (input: PdfExportInput) => Promise<{ saved: boolean; filePath?: string }>
}

export type Img2PdfLayout = 'a4' | 'a4-full' | 'original'
export type Img2PdfQuality = 'jpeg' | 'png'

export interface ImportedImage {
  id: string
  filePath: string
  fileName: string
  url: string
  size: number
}

export interface Img2PdfPageData {
  data: ArrayBuffer
  width: number
  height: number
  format: 'jpeg' | 'png'
}

export interface Img2PdfExportInput {
  title: string
  artist: string
  layout: Img2PdfLayout
  quality: Img2PdfQuality
  pages: Img2PdfPageData[]
  defaultDir?: string
  /** 自动化测试用：必须位于已绑定曲库内。 */
  targetPath?: string
}

export interface Img2PdfApi {
  pickImages: () => Promise<ImportedImage[]>
  addImages: (paths: string[]) => Promise<ImportedImage[]>
  exportPdf: (
    input: Img2PdfExportInput
  ) => Promise<{ saved: boolean; filePath?: string; indexed?: boolean }>
}

export interface PracticeApi {
  active: () => Promise<ActivePractice | null>
  start: (songId: string) => Promise<ActivePractice>
  stop: () => Promise<PracticeStats>
  stats: () => Promise<PracticeStats>
  day: (date: string) => Promise<PracticeDayDetail>
  onChanged: (callback: (stats: PracticeStats) => void) => () => void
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
  /** 读取当前主题偏好与解析结果。 */
  theme: () => Promise<ThemeState>
  /** 设置主题（system / light / dark），同时驱动原生标题栏。 */
  setTheme: (preference: ThemePreference) => Promise<ThemeState>
  /** 系统外观或主题设置变化时推送。返回取消订阅函数。 */
  onThemeChanged: (callback: (state: ThemeState) => void) => () => void
  /** 渲染层错误写入主进程日志。 */
  logError: (message: string, detail?: string) => void
  /** 打开日志目录。 */
  openLogs: () => Promise<void>
  /** 在 Finder / 资源管理器中定位文件。 */
  reveal: (filePath: string) => Promise<void>
  /** 用系统默认浏览器打开 https 链接。 */
  openExternal: (url: string) => Promise<void>
  /** 拖拽进窗口的文件取真实路径（Electron webUtils）。 */
  pathForFile: (file: File) => string
}

export interface TabflowApi {
  library: LibraryApi
  playlists: PlaylistApi
  pdf: PdfApi
  img2pdf: Img2PdfApi
  practice: PracticeApi
  system: SystemApi
}
