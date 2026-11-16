import { contextBridge, ipcRenderer } from 'electron'
import type { TabflowApi } from '../src/types/api'

const api: TabflowApi = {
  library: {
    initial: () => ipcRenderer.invoke('library:initial'),
    pickFolder: () => ipcRenderer.invoke('library:pickFolder'),
    scan: (folder: string) => ipcRenderer.invoke('library:scan', folder),
    readText: (filePath: string) => ipcRenderer.invoke('library:readText', filePath)
  },
  system: {
    info: () => ipcRenderer.invoke('system:info'),
    reveal: (filePath: string) => ipcRenderer.invoke('system:reveal', filePath),
    openExternal: (url: string) => ipcRenderer.invoke('system:openExternal', url)
  }
}

contextBridge.exposeInMainWorld('api', api)
