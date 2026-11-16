import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import type { PdfExportInput, TabflowApi } from '../src/types/api'
import type { LibrarySnapshot, ReadingPosition } from '../src/types/song'

const api: TabflowApi = {
  library: {
    initial: () => ipcRenderer.invoke('library:initial'),
    pickFolder: () => ipcRenderer.invoke('library:pickFolder'),
    refresh: () => ipcRenderer.invoke('library:refresh'),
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
  system: {
    info: () => ipcRenderer.invoke('system:info'),
    reveal: (filePath: string) => ipcRenderer.invoke('system:reveal', filePath),
    openExternal: (url: string) => ipcRenderer.invoke('system:openExternal', url)
  }
}

contextBridge.exposeInMainWorld('api', api)
