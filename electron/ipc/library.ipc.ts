import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { basename, dirname, extname, join } from 'node:path'
import type { LibrarySnapshot, Playlist, Song, SongPatch } from '../../src/types/song'
import {
  addLibraryRoot,
  addSongToPlaylist,
  createPlaylist,
  createTextFile,
  deletePlaylist,
  getLibrarySnapshot,
  getReadingPosition,
  migrateFavorites,
  readTextFile,
  recordOpen,
  refreshLibrary,
  refreshLibraryRoot,
  removeLibraryRoot,
  removeSongFromPlaylist,
  renameLibraryRoot,
  renamePlaylist,
  renameSong,
  reorderPlaylist,
  saveReadingPosition,
  setFavorite,
  subscribeLibrary,
  trashSongs,
  updateSong,
  writeTextFile,
  writeTextFileAs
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

/** 把曲名转成安全的默认文件名，保留中文。 */
function safeFileName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.slice(0, 80) || '未命名曲谱'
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

  ipcMain.handle('library:removeRoot', (_event, rootId: unknown): Promise<LibrarySnapshot> => {
    return removeLibraryRoot(requireId(rootId, '目录 ID'))
  })

  ipcMain.handle('library:rescanRoot', (_event, rootId: unknown): Promise<LibrarySnapshot> => {
    return refreshLibraryRoot(requireId(rootId, '目录 ID'))
  })

  ipcMain.handle('library:trashSongs', (_event, songIds: unknown) => {
    if (!Array.isArray(songIds)) throw new Error('曲目列表无效')
    const ids = songIds.filter(
      (songId): songId is string => typeof songId === 'string' && songId.trim().length > 0
    )
    if (ids.length === 0) throw new Error('没有选择曲目')
    return trashSongs(ids)
  })

  ipcMain.handle('library:renameSong', (_event, songId: unknown, input: unknown) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error('重命名参数无效')
    }
    const { title, fileName } = input as { title?: unknown; fileName?: unknown }
    return renameSong(requireId(songId, '曲目 ID'), {
      title: typeof title === 'string' ? title : undefined,
      fileName: typeof fileName === 'string' ? fileName : undefined
    })
  })

  ipcMain.handle('library:renameRoot', (_event, rootId: unknown, name: unknown) => {
    if (typeof name !== 'string') throw new Error('目录名称无效')
    return renameLibraryRoot(requireId(rootId, '目录 ID'), name)
  })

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

  ipcMain.handle('library:writeText', (_event, filePath: unknown, content: unknown): Promise<{ savedAt: number }> => {
    if (typeof content !== 'string') throw new Error('内容格式无效')
    return writeTextFile(requireId(filePath, '文件路径'), content)
  })

  ipcMain.handle(
    'library:saveTextAs',
    async (event, sourcePath: unknown, content: unknown): Promise<{ filePath: string; indexed: boolean } | null> => {
      if (typeof content !== 'string') throw new Error('内容格式无效')
      const source = requireId(sourcePath, '源文件路径')
      const window = BrowserWindow.fromWebContents(event.sender)

      const dialogOptions: Electron.SaveDialogOptions = {
        title: '另存为 ChordPro 曲谱',
        defaultPath: join(dirname(source), `${basename(source, extname(source))}-副本.pro`),
        filters: [{ name: 'ChordPro 曲谱', extensions: ['pro', 'cho', 'chordpro', 'chopro', 'crd'] }]
      }

      const result = window
        ? await dialog.showSaveDialog(window, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions)

      if (result.canceled || !result.filePath) return null

      let targetPath = result.filePath
      if (!extname(targetPath)) targetPath = `${targetPath}.pro`

      const written = await writeTextFileAs(targetPath, content)
      return { filePath: targetPath, indexed: written.indexed }
    }
  )

  ipcMain.handle(
    'library:createText',
    async (
      event,
      input: unknown
    ): Promise<{ filePath: string; songId: string | null; indexed: boolean } | null> => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new Error('新建曲谱参数无效')
      }
      const { title, content } = input as { title?: unknown; content?: unknown }
      if (typeof title !== 'string' || !title.trim()) throw new Error('曲名不能为空')
      if (typeof content !== 'string') throw new Error('内容格式无效')

      const window = BrowserWindow.fromWebContents(event.sender)
      const snapshot = getLibrarySnapshot()
      const writableRoot =
        [...snapshot.roots].reverse().find((root) => !root.isSample) ?? snapshot.roots[0]
      const defaultName = `${safeFileName(title)}.pro`
      const defaultPath = writableRoot
        ? join(writableRoot.path, defaultName)
        : join(app.getPath('documents'), defaultName)

      const dialogOptions: Electron.SaveDialogOptions = {
        title: '新建 ChordPro 曲谱',
        buttonLabel: '创建',
        defaultPath,
        filters: [{ name: 'ChordPro 曲谱', extensions: ['pro', 'cho', 'chordpro', 'chopro', 'crd'] }]
      }

      const result = window
        ? await dialog.showSaveDialog(window, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions)

      if (result.canceled || !result.filePath) return null

      let targetPath = result.filePath
      if (!extname(targetPath)) targetPath = `${targetPath}.pro`

      return createTextFile(targetPath, content)
    }
  )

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
      mode: data.mode === 'dual' ? 'dual' : 'single',
      fit:
        data.fit === 'width' || data.fit === 'page' || data.fit === 'custom' ? data.fit : undefined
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
