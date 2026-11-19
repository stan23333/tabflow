import { app, BrowserWindow, ipcMain, shell } from 'electron'
import type { AppInfo } from '../../src/types/api'
import type { ResolvedTheme, ThemePreference } from '../../src/types/theme'
import { isThemePreference } from '../../src/types/theme'
import {
  currentResolvedTheme,
  getThemePreference,
  setThemePreference,
  subscribeThemeChanged
} from '../services/theme.service'
import { openLogDirectory, writeLog } from '../services/logger.service'

interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
}

export function registerSystemIpc(): void {
  ipcMain.handle('system:info', (): AppInfo => {
    return {
      platform: process.platform,
      arch: process.arch,
      isMac: process.platform === 'darwin',
      appVersion: app.getVersion(),
      versions: {
        electron: process.versions.electron ?? '',
        chrome: process.versions.chrome ?? '',
        node: process.versions.node
      }
    }
  })

  ipcMain.handle('system:theme', (): ThemeState => {
    return { preference: getThemePreference(), resolved: currentResolvedTheme() }
  })

  ipcMain.on('system:logError', (_event, message: unknown, detail: unknown) => {
    if (typeof message !== 'string' || !message) return
    void writeLog('error', `renderer: ${message}`, typeof detail === 'string' ? detail : undefined)
  })

  ipcMain.handle('system:openLogs', (): Promise<void> => openLogDirectory())

  ipcMain.handle('system:setTheme', (_event, value: unknown): ThemeState => {
    if (!isThemePreference(value)) throw new Error('主题设置无效')
    return setThemePreference(value)
  })

  subscribeThemeChanged((state) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send('system:themeChanged', state)
      }
    }
  })

  ipcMain.handle('system:reveal', async (_event, filePath: unknown): Promise<void> => {
    if (typeof filePath !== 'string' || !filePath) {
      throw new Error('无效的文件路径')
    }
    shell.showItemInFolder(filePath)
  })

  ipcMain.handle('system:openExternal', async (_event, url: unknown): Promise<void> => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
      throw new Error('仅允许打开 http/https 链接')
    }
    await shell.openExternal(url)
  })
}
