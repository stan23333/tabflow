import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { IpcRendererEvent } from 'electron'
import type { Img2PdfExportInput, PdfExportInput, TabflowApi, ThemeState } from '../src/types/api'
import type { PracticeStats } from '../src/types/practice'
import type { LibrarySnapshot, ReadingPosition } from '../src/types/song'

const api: TabflowApi = {
  library: {
    initial: () => ipcRenderer.invoke('library:initial'),
    pickFolder: () => ipcRenderer.invoke('library:pickFolder'),
    refresh: () => ipcRenderer.invoke('library:refresh'),
    removeRoot: (rootId: string) => ipcRenderer.invoke('library:removeRoot', rootId),
    rescanRoot: (rootId: string) => ipcRenderer.invoke('library:rescanRoot', rootId),
    trashSongs: (songIds: string[]) => ipcRenderer.invoke('library:trashSongs', songIds),
    renameSong: (songId: string, input: { title?: string; fileName?: string }) =>
      ipcRenderer.invoke('library:renameSong', songId, input),
    renameRoot: (rootId: string, name: string) =>
      ipcRenderer.invoke('library:renameRoot', rootId, name),
    updateSong: (songId: string, patch) => ipcRenderer.invoke('library:updateSong', songId, patch),
    toggleFavorite: (songId: string, favorite: boolean) =>
      ipcRenderer.invoke('library:toggleFavorite', songId, favorite),
    recordOpen: (songId: string) => ipcRenderer.invoke('library:recordOpen', songId),
    migrateFavorites: (songIds: string[]) => ipcRenderer.invoke('library:migrateFavorites', songIds),
    readText: (filePath: string) => ipcRenderer.invoke('library:readText', filePath),
    writeText: (filePath: string, content: string) =>
      ipcRenderer.invoke('library:writeText', filePath, content),
    saveTextAs: (sourcePath: string, content: string) =>
      ipcRenderer.invoke('library:saveTextAs', sourcePath, content),
    createText: (input) => ipcRenderer.invoke('library:createText', input),
    getReadingPosition: (songId: string) => ipcRenderer.invoke('library:getReadingPosition', songId),
    saveReadingPosition: (songId: string, position: Omit<ReadingPosition, 'updatedAt'>) =>
      ipcRenderer.invoke('library:saveReadingPosition', songId, position),
    onChanged: (callback: (snapshot: LibrarySnapshot) => void) => {
      const listener = (_event: IpcRendererEvent, snapshot: LibrarySnapshot): void => callback(snapshot)
      ipcRenderer.on('library:changed', listener)
      return () => {
        ipcRenderer.removeListener('library:changed', listener)
      }
    }
  },
  playlists: {
    create: (name: string) => ipcRenderer.invoke('playlist:create', name),
    rename: (playlistId: string, name: string) => ipcRenderer.invoke('playlist:rename', playlistId, name),
    remove: (playlistId: string) => ipcRenderer.invoke('playlist:remove', playlistId),
    reorder: (playlistId: string, songIds: string[]) =>
      ipcRenderer.invoke('playlist:reorder', playlistId, songIds),
    addSong: (playlistId: string, songId: string) =>
      ipcRenderer.invoke('playlist:addSong', playlistId, songId),
    removeSong: (playlistId: string, songId: string) =>
      ipcRenderer.invoke('playlist:removeSong', playlistId, songId)
  },
  pdf: {
    exportChordPro: (input: PdfExportInput) => ipcRenderer.invoke('pdf:exportChordPro', input)
  },
  img2pdf: {
    pickImages: () => ipcRenderer.invoke('img2pdf:pickImages'),
    addImages: (paths: string[]) => ipcRenderer.invoke('img2pdf:addImages', paths),
    exportPdf: (input: Img2PdfExportInput) => ipcRenderer.invoke('img2pdf:exportPdf', input)
  },
  practice: {
    active: () => ipcRenderer.invoke('practice:active'),
    start: (songId: string) => ipcRenderer.invoke('practice:start', songId),
    stop: () => ipcRenderer.invoke('practice:stop'),
    stats: () => ipcRenderer.invoke('practice:stats'),
    day: (date: string) => ipcRenderer.invoke('practice:day', date),
    onChanged: (callback: (stats: PracticeStats) => void) => {
      const listener = (_event: IpcRendererEvent, stats: PracticeStats): void => callback(stats)
      ipcRenderer.on('practice:changed', listener)
      return () => {
        ipcRenderer.removeListener('practice:changed', listener)
      }
    }
  },
  system: {
    info: () => ipcRenderer.invoke('system:info'),
    theme: () => ipcRenderer.invoke('system:theme'),
    setTheme: (preference) => ipcRenderer.invoke('system:setTheme', preference),
    onThemeChanged: (callback) => {
      const listener = (_event: IpcRendererEvent, state: ThemeState): void => callback(state)
      ipcRenderer.on('system:themeChanged', listener)
      return () => {
        ipcRenderer.removeListener('system:themeChanged', listener)
      }
    },
    logError: (message: string, detail?: string) =>
      ipcRenderer.send('system:logError', message, detail),
    openLogs: () => ipcRenderer.invoke('system:openLogs'),
    reveal: (filePath: string) => ipcRenderer.invoke('system:reveal', filePath),
    openExternal: (url: string) => ipcRenderer.invoke('system:openExternal', url),
    pathForFile: (file: unknown) => {
      try {
        return webUtils.getPathForFile(file as never)
      } catch {
        return ''
      }
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
