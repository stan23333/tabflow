import { app, BrowserWindow, nativeTheme, net, protocol, shell } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerLibraryIpc } from './ipc/library.ipc'
import { registerImg2PdfIpc } from './ipc/img2pdf.ipc'
import { registerPdfIpc } from './ipc/pdf.ipc'
import { registerPracticeIpc } from './ipc/practice.ipc'
import { registerSystemIpc } from './ipc/system.ipc'
import { disposeLibrary, initLibrary, isPathAllowed } from './services/library.service'
import { disposePracticeService, initPracticeService } from './services/practice.service'
import { isImportPathAllowed } from './services/import-allowlist'
import {
  applyWindowTheme,
  currentResolvedTheme,
  handleSystemThemeChange,
  loadThemePreference,
  themeWindowBackground,
  TITLE_BAR_HEIGHT
} from './services/theme.service'
import { initLogger, installMainLogging, writeLog } from './services/logger.service'

const RENDERER_ROOT = join(__dirname, '../renderer')
const STARTED_AT = Date.now()

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      bypassCSP: false
    }
  },
  {
    scheme: 'local-file',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      bypassCSP: false
    }
  }
])

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const isMac = process.platform === 'darwin'
  const windowBackground = themeWindowBackground(currentResolvedTheme())
  const windowIcon = join(app.getAppPath(), 'build/icon.png')

  const options: BrowserWindowConstructorOptions = {
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    backgroundColor: windowBackground,
    title: 'TabFlow',
    ...(existsSync(windowIcon) ? { icon: windowIcon } : {}),
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 18, y: 16 } }
      : {
          titleBarOverlay: {
            color: windowBackground,
            symbolColor: currentResolvedTheme() === 'dark' ? '#c9ccd6' : '#3a3f49',
            height: TITLE_BAR_HEIGHT
          }
        }),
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
    void writeLog('info', 'window ready', `ready in ${Date.now() - STARTED_AT}ms`)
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

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    void writeLog('error', 'render-process-gone', JSON.stringify(details))
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    if (url.startsWith('app://tabflow/')) return
    event.preventDefault()
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void mainWindow.loadURL(devUrl)
  } else {
    void mainWindow.loadURL('app://tabflow/index.html')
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

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.bcmap': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8'
}

function registerAppProtocol(): void {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url)
    let pathname = decodeURIComponent(url.pathname)
    if (!pathname || pathname === '/') pathname = '/index.html'

    const root = normalize(RENDERER_ROOT)
    const filePath = normalize(join(root, pathname))
    if (filePath !== root && !filePath.startsWith(root.endsWith(sep) ? root : `${root}${sep}`)) {
      return new Response('Forbidden', { status: 403 })
    }

    try {
      const data = await readFile(filePath)
      return new Response(new Uint8Array(data), {
        headers: {
          'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache'
        }
      })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}

function registerLocalFileProtocol(): void {
  protocol.handle('local-file', async (request) => {
    let filePath = ''
    try {
      filePath = toFileSystemPath(request.url)
    } catch {
      return new Response('Bad Request', { status: 400 })
    }

    if (!isPathAllowed(filePath) && !isImportPathAllowed(filePath)) {
      return new Response('Forbidden', { status: 403 })
    }

    try {
      const response = await net.fetch(pathToFileURL(filePath).toString())
      const headers = new Headers(response.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      headers.set('Cache-Control', 'no-cache')
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}

async function bootstrap(): Promise<void> {
  installMainLogging()
  await initLogger()
  void writeLog(
    'info',
    'bootstrap',
    `version=${app.getVersion()} platform=${process.platform} arch=${process.arch}`
  )

  if (process.platform === 'win32') {
    app.setAppUserModelId('com.tabflow.desktop')
  }

  registerLocalFileProtocol()
  registerAppProtocol()
  registerLibraryIpc()
  registerPdfIpc()
  registerImg2PdfIpc()
  registerPracticeIpc()
  registerSystemIpc()
  loadThemePreference()
  applyWindowTheme()
  // 跟随系统时，系统外观切换后同步窗口底色、标题栏按钮与渲染层。
  nativeTheme.on('updated', () => handleSystemThemeChange())
  await prepareSampleLibrary()
  await initPracticeService()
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
    void Promise.allSettled([disposeLibrary(), disposePracticeService()]).finally(() => {
      app.quit()
    })
  })
}
