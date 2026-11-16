import { BrowserWindow, ipcMain } from 'electron'
import type { ActivePractice, PracticeDayDetail, PracticeStats } from '../../src/types/practice'
import {
  getActivePractice,
  getPracticeDay,
  getPracticeStats,
  startPractice,
  stopPractice,
  subscribePractice
} from '../services/practice.service'

function requireSongId(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('曲目 ID 无效')
  return value
}

export function registerPracticeIpc(): void {
  ipcMain.handle('practice:active', (): ActivePractice | null => getActivePractice())

  ipcMain.handle('practice:start', (_event, songId: unknown): ActivePractice => {
    return startPractice(requireSongId(songId))
  })

  ipcMain.handle('practice:stop', (): PracticeStats => stopPractice())

  ipcMain.handle('practice:stats', (): PracticeStats => getPracticeStats())

  ipcMain.handle('practice:day', (_event, date: unknown): PracticeDayDetail => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('日期格式无效')
    }
    return getPracticeDay(date)
  })

  subscribePractice((stats) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send('practice:changed', stats)
      }
    }
  })
}
