import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isPathAllowed } from '../services/library.service'

const MAX_HTML_BYTES = 8 * 1024 * 1024

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned.slice(0, 80) || 'TabFlow-曲谱'
}

function validateInput(value: unknown): { html: string; suggestedName: string; targetPath?: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('导出参数无效')
  const input = value as Record<string, unknown>
  if (typeof input.html !== 'string' || !input.html.trim()) throw new Error('导出内容为空')
  if (Buffer.byteLength(input.html, 'utf8') > MAX_HTML_BYTES) throw new Error('导出内容过大')
  if (typeof input.suggestedName !== 'string') throw new Error('文件名无效')

  const targetPath = typeof input.targetPath === 'string' && input.targetPath.trim() ? input.targetPath : undefined
  if (targetPath) {
    if (!targetPath.toLowerCase().endsWith('.pdf')) throw new Error('导出目标必须是 PDF')
    if (!isPathAllowed(targetPath)) throw new Error('导出目标不在已绑定曲库内')
  }

  return { html: input.html, suggestedName: input.suggestedName, targetPath }
}

async function renderPdf(html: string, targetPath: string): Promise<void> {
  const temporaryPath = join(
    app.getPath('temp'),
    `tabflow-print-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.html`
  )
  await writeFile(temporaryPath, html, 'utf8')

  const printWindow = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      javascript: true,
      spellcheck: false
    }
  })

  try {
    await printWindow.loadFile(temporaryPath)
    await printWindow.webContents
      .executeJavaScript('document.fonts.ready.then(() => true)')
      .catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 120))

    const pdf = await printWindow.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: 'A4'
    })
    await writeFile(targetPath, pdf)
  } finally {
    if (!printWindow.isDestroyed()) printWindow.destroy()
    await unlink(temporaryPath).catch(() => undefined)
  }
}

export function registerPdfIpc(): void {
  ipcMain.handle(
    'pdf:exportChordPro',
    async (event, value: unknown): Promise<{ saved: boolean; filePath?: string }> => {
      const input = validateInput(value)
      const window = BrowserWindow.fromWebContents(event.sender)

      let targetPath = input.targetPath
      if (!targetPath) {
        const dialogOptions: Electron.SaveDialogOptions = {
          title: '导出 A4 PDF',
          defaultPath: join(app.getPath('documents'), `${sanitizeFileName(input.suggestedName)}.pdf`),
          filters: [{ name: 'PDF 文档', extensions: ['pdf'] }]
        }

        const result = window
          ? await dialog.showSaveDialog(window, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions)

        if (result.canceled || !result.filePath) return { saved: false }
        targetPath = result.filePath.toLowerCase().endsWith('.pdf')
          ? result.filePath
          : `${result.filePath}.pdf`
      }

      await renderPdf(input.html, targetPath)
      return { saved: true, filePath: targetPath }
    }
  )
}
