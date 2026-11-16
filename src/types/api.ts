import type { LibraryScanResult } from './song'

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
  /** 启动时自动载入的内置示例曲库（无则返回 null）。 */
  initial: () => Promise<LibraryScanResult | null>
  /** 打开系统文件夹选择框并扫描所选目录。 */
  pickFolder: () => Promise<LibraryScanResult | null>
  /** 扫描指定目录（用于后续的「重新扫描」）。 */
  scan: (folder: string) => Promise<LibraryScanResult>
  /** 读取曲谱文本内容（仅限已绑定目录内的 ChordPro 文本）。 */
  readText: (filePath: string) => Promise<string>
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
  system: SystemApi
}
