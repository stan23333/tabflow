import { app, ipcMain, shell } from 'electron'
import type { AppInfo } from '../../src/types/api'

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
