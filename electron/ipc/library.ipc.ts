import { BrowserWindow, dialog, ipcMain } from 'electron'
import type { LibrarySnapshot, Playlist, Song, SongPatch } from '../../src/types/song'
import {
  addLibraryRoot,
  addSongToPlaylist,
  createPlaylist,
  deletePlaylist,
  getLibrarySnapshot,
  getReadingPosition,
  migrateFavorites,
  readTextFile,
  recordOpen,
  refreshLibrary,
  removeSongFromPlaylist,
  renamePlaylist,
  reorderPlaylist,
  saveReadingPosition,
  setFavorite,
  subscribeLibrary,
  updateSong
} from '../services/library.service'

function requireId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label}无效`)
  }
  return value
}

function requirePatch(value: unknown): SongPatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('元数据格式无效')
  }
  return value as SongPatch
}

export function registerLibraryIpc(): void {
  ipcMain.handle('library:initial', (): LibrarySnapshot => getLibrarySnapshot())

  ipcMain.handle('library:pickFolder', async (event): Promise<LibrarySnapshot | null> => {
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

    return addLibraryRoot(folder)
  })

  ipcMain.handle('library:refresh', (): Promise<LibrarySnapshot> => refreshLibrary())

  ipcMain.handle('library:updateSong', (_event, songId: unknown, patch: unknown): Song => {
    return updateSong(requireId(songId, '曲目 ID'), requirePatch(patch))
  })

  ipcMain.handle('library:toggleFavorite', (_event, songId: unknown, favorite: unknown): Song => {
    return setFavorite(requireId(songId, '曲目 ID'), favorite === true)
  })

  ipcMain.handle('library:recordOpen', (_event, songId: unknown): Song => {
    return recordOpen(requireId(songId, '曲目 ID'))
  })

  ipcMain.handle('library:migrateFavorites', (_event, songIds: unknown): void => {
    if (!Array.isArray(songIds)) throw new Error('收藏数据格式无效')
    migrateFavorites(songIds.filter((songId): songId is string => typeof songId === 'string'))
  })

  ipcMain.handle('library:readText', (_event, filePath: unknown): Promise<string> => {
    return readTextFile(requireId(filePath, '文件路径'))
  })

  ipcMain.handle('library:getReadingPosition', (_event, songId: unknown) => {
    return getReadingPosition(requireId(songId, '曲目 ID'))
  })

  ipcMain.handle('library:saveReadingPosition', (_event, songId: unknown, position: unknown): void => {
    if (!position || typeof position !== 'object' || Array.isArray(position)) {
      throw new Error('阅读位置数据无效')
    }
    const data = position as Record<string, unknown>
    saveReadingPosition(requireId(songId, '曲目 ID'), {
      page: Number(data.page),
      ratio: Number(data.ratio),
      scale: Number(data.scale),
      mode: data.mode === 'dual' ? 'dual' : 'single'
    })
  })

  ipcMain.handle('playlist:create', (_event, name: unknown): Playlist => createPlaylist(String(name ?? '')))

  ipcMain.handle('playlist:rename', (_event, playlistId: unknown, name: unknown): Playlist => {
    return renamePlaylist(requireId(playlistId, '歌单 ID'), String(name ?? ''))
  })

  ipcMain.handle('playlist:remove', (_event, playlistId: unknown): void => {
    deletePlaylist(requireId(playlistId, '歌单 ID'))
  })

  ipcMain.handle('playlist:addSong', (_event, playlistId: unknown, songId: unknown): Playlist => {
    return addSongToPlaylist(requireId(playlistId, '歌单 ID'), requireId(songId, '曲目 ID'))
  })

  ipcMain.handle('playlist:removeSong', (_event, playlistId: unknown, songId: unknown): Playlist => {
    return removeSongFromPlaylist(requireId(playlistId, '歌单 ID'), requireId(songId, '曲目 ID'))
  })

  ipcMain.handle('playlist:reorder', (_event, playlistId: unknown, songIds: unknown): Playlist => {
    if (!Array.isArray(songIds)) throw new Error('歌单排序数据无效')
    return reorderPlaylist(
      requireId(playlistId, '歌单 ID'),
      songIds.filter((songId): songId is string => typeof songId === 'string')
    )
  })

  subscribeLibrary((snapshot) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send('library:changed', snapshot)
      }
    }
  })
}
