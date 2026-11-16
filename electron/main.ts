import { app, BrowserWindow, net, protocol, shell } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerLibraryIpc } from './ipc/library.ipc'
import { registerSystemIpc } from './ipc/system.ipc'
import { disposeLibrary, initLibrary, isPathAllowed } from './services/library.service'

const WINDOW_BACKGROUND = '#0b0c0f'
const TITLE_BAR_HEIGHT = 46

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'local-file',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: false
    }
  }
])

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const isMac = process.platform === 'darwin'

  const options: BrowserWindowConstructorOptions = {
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    backgroundColor: WINDOW_BACKGROUND,
    title: 'TabFlow',
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 18, y: 16 } }
      : { titleBarOverlay: { color: WINDOW_BACKGROUND, symbolColor: '#c9ccd6', height: TITLE_BAR_HEIGHT } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  }

  mainWindow = new BrowserWindow(options)

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    event.preventDefault()
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void mainWindow.loadURL(devUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** 启动时把内置示例曲库扫描成「已绑定曲库」，让首次打开就有真实数据可浏览。 */
async function prepareSampleLibrary(): Promise<void> {
  await initLibrary(join(app.getAppPath(), 'samples'))
}

function toFileSystemPath(requestUrl: string): string {
  const url = new URL(requestUrl)
  let pathname = decodeURIComponent(url.pathname)
  if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(pathname)) {
    pathname = pathname.slice(1)
  }
  return pathname
}

function registerLocalFileProtocol(): void {
  protocol.handle('local-file', async (request) => {
    let filePath = ''
    try {
      filePath = toFileSystemPath(request.url)
    } catch {
      return new Response('Bad Request', { status: 400 })
    }

    if (!isPathAllowed(filePath)) {
      return new Response('Forbidden', { status: 403 })
    }

    try {
      return await net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}

async function bootstrap(): Promise<void> {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.tabflow.desktop')
  }

  registerLocalFileProtocol()
  registerLibraryIpc()
  registerSystemIpc()
  await prepareSampleLibrary()
  createWindow()
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(bootstrap).catch((error: unknown) => {
    console.error('[tabflow] 启动失败', error)
    app.quit()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  let flushing = false
  app.on('before-quit', (event) => {
    if (flushing) return
    flushing = true
    event.preventDefault()
    void disposeLibrary().finally(() => {
      app.quit()
    })
  })
}
