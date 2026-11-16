import { BrowserWindow, dialog, ipcMain } from 'electron'
import { getInitialScan, readTextFile, scanFolder, setInitialScan } from '../services/library.service'
import type { LibraryScanResult } from '../../src/types/song'

export function registerLibraryIpc(): void {
  ipcMain.handle('library:initial', (): LibraryScanResult | null => getInitialScan())

  ipcMain.handle('library:pickFolder', async (event): Promise<LibraryScanResult | null> => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const dialogOptions: Electron.OpenDialogOptions = {
      title: '选择曲谱文件夹',
      buttonLabel: '绑定此文件夹',
      properties: ['openDirectory', 'createDirectory']
    }

    const result = window
      ? await dialog.showOpenDialog(window, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions)

    const folder = result.filePaths[0]
    if (result.canceled || !folder) return null

    const scan = await scanFolder(folder)
    setInitialScan(scan)
    return scan
  })

  ipcMain.handle('library:scan', async (_event, folder: unknown): Promise<LibraryScanResult> => {
    if (typeof folder !== 'string' || !folder.trim()) {
      throw new Error('无效的文件夹路径')
    }
    const scan = await scanFolder(folder)
    setInitialScan(scan)
    return scan
  })

  ipcMain.handle('library:readText', async (_event, filePath: unknown): Promise<string> => {
    if (typeof filePath !== 'string' || !filePath) {
      throw new Error('无效的文件路径')
    }
    return readTextFile(filePath)
  })
}
