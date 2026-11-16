import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { stat, writeFile } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { v4 as uuidv4 } from 'uuid'
import type { ImportedImage, Img2PdfExportInput, Img2PdfLayout, Img2PdfQuality } from '../../src/types/api'
import { isPathAllowed } from '../services/library.service'
import { allowImportPath } from '../services/import-allowlist'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'])
const MAX_IMAGES = 50
const MAX_IMAGE_BYTES = 40 * 1024 * 1024
const MAX_PAGE_BYTES = 30 * 1024 * 1024
const A4_WIDTH = 595.28
const A4_HEIGHT = 841.89

interface NormalizedPage {
  data: Uint8Array
  width: number
  height: number
  format: 'jpeg' | 'png'
}

interface NormalizedExportInput extends Omit<Img2PdfExportInput, 'pages'> {
  pages: NormalizedPage[]
}

function toLocalFileUrl(filePath: string): string {
  const normalized = resolve(filePath).replace(/\\/g, '/')
  const withLeadingSlash = normalized.startsWith('/') ? normalized : `/${normalized}`
  // 固定 host，避免 Windows 盘符被 URL 解析成 host（local-file://c/...）。
  return `local-file://file${encodeURI(withLeadingSlash)}`
}

async function buildImportedImage(filePath: string): Promise<ImportedImage | null> {
  const absolute = resolve(filePath)
  if (!IMAGE_EXTENSIONS.has(extname(absolute).toLowerCase())) return null

  const info = await stat(absolute).catch(() => null)
  if (!info?.isFile() || info.size > MAX_IMAGE_BYTES) return null

  allowImportPath(absolute)
  return {
    id: uuidv4(),
    filePath: absolute,
    fileName: basename(absolute),
    url: toLocalFileUrl(absolute),
    size: info.size
  }
}

async function addImages(paths: unknown): Promise<ImportedImage[]> {
  if (!Array.isArray(paths)) throw new Error('图片列表无效')
  if (paths.length > MAX_IMAGES) throw new Error(`一次最多导入 ${MAX_IMAGES} 张图片`)

  const result: ImportedImage[] = []
  const seen = new Set<string>()

  for (const value of paths) {
    if (typeof value !== 'string' || !value.trim()) continue
    const normalized = resolve(value)
    if (seen.has(normalized)) continue
    seen.add(normalized)

    try {
      const image = await buildImportedImage(normalized)
      if (image) result.push(image)
    } catch {
      // 单张失败继续处理其余图片。
    }
    if (result.length >= MAX_IMAGES) break
  }

  return result
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned.slice(0, 80) || '图片拼谱'
}

function toBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  throw new Error('图片数据无效')
}

function validateExportInput(value: unknown): NormalizedExportInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('导出参数无效')
  const input = value as Record<string, unknown>

  if (typeof input.title !== 'string' || !input.title.trim()) throw new Error('标题不能为空')
  const layout = input.layout
  if (layout !== 'a4' && layout !== 'a4-full' && layout !== 'original') throw new Error('页面规格无效')
  const quality = input.quality
  if (quality !== 'jpeg' && quality !== 'png') throw new Error('图片质量无效')

  if (!Array.isArray(input.pages) || input.pages.length === 0) throw new Error('没有可合成的图片')
  if (input.pages.length > MAX_IMAGES) throw new Error(`一次最多合成 ${MAX_IMAGES} 页`)

  const pages = input.pages.map((page, index) => {
    if (!page || typeof page !== 'object' || Array.isArray(page)) throw new Error('页面数据无效')
    const record = page as Record<string, unknown>
    const data = toBytes(record.data)
    const width = Number(record.width)
    const height = Number(record.height)
    const format: 'jpeg' | 'png' | null =
      record.format === 'png' ? 'png' : record.format === 'jpeg' ? 'jpeg' : null
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error(`第 ${index + 1} 页尺寸无效`)
    }
    if (!format) throw new Error(`第 ${index + 1} 页格式无效`)
    if (data.byteLength > MAX_PAGE_BYTES) throw new Error(`第 ${index + 1} 页图片过大`)
    return { data, width, height, format }
  })

  const targetPath = typeof input.targetPath === 'string' && input.targetPath.trim() ? input.targetPath : undefined
  if (targetPath) {
    if (!targetPath.toLowerCase().endsWith('.pdf')) throw new Error('导出目标必须是 PDF')
    if (!isPathAllowed(targetPath)) throw new Error('导出目标不在已绑定曲库内')
  }

  const defaultDir = typeof input.defaultDir === 'string' && input.defaultDir.trim() ? input.defaultDir : undefined

  return {
    title: input.title.trim().slice(0, 200),
    artist: typeof input.artist === 'string' ? input.artist.trim().slice(0, 120) : '',
    layout: layout as Img2PdfLayout,
    quality: quality as Img2PdfQuality,
    pages,
    defaultDir,
    targetPath
  }
}

async function composePdf(input: NormalizedExportInput, targetPath: string): Promise<void> {
  const document = await PDFDocument.create()
  document.setTitle(input.title)
  document.setAuthor(input.artist || 'TabFlow')
  document.setCreator('TabFlow')
  document.setProducer('TabFlow')

  for (const page of input.pages) {
    const bytes = page.data
    const image = page.format === 'png' ? await document.embedPng(bytes) : await document.embedJpg(bytes)

    if (input.layout === 'original') {
      const scale = 72 / 96
      const pageWidth = Math.max(1, page.width * scale)
      const pageHeight = Math.max(1, page.height * scale)
      const pdfPage = document.addPage([pageWidth, pageHeight])
      pdfPage.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight })
      continue
    }

    const pdfPage = document.addPage([A4_WIDTH, A4_HEIGHT])
    const margin = input.layout === 'a4' ? 34 : 0
    const availableWidth = A4_WIDTH - margin * 2
    const availableHeight = A4_HEIGHT - margin * 2
    const ratio = Math.min(availableWidth / page.width, availableHeight / page.height)
    const width = page.width * ratio
    const height = page.height * ratio

    pdfPage.drawImage(image, {
      x: (A4_WIDTH - width) / 2,
      y: (A4_HEIGHT - height) / 2,
      width,
      height
    })
  }

  const bytes = await document.save()
  await writeFile(targetPath, bytes)
}

export function registerImg2PdfIpc(): void {
  ipcMain.handle('img2pdf:pickImages', async (event): Promise<ImportedImage[]> => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: '选择谱图',
      buttonLabel: '导入',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    }

    const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return []
    return addImages(result.filePaths)
  })

  ipcMain.handle('img2pdf:addImages', (_event, paths: unknown): Promise<ImportedImage[]> => {
    return addImages(paths)
  })

  ipcMain.handle(
    'img2pdf:exportPdf',
    async (event, value: unknown): Promise<{ saved: boolean; filePath?: string; indexed?: boolean }> => {
      const input = validateExportInput(value)
      const window = BrowserWindow.fromWebContents(event.sender)

      let targetPath = input.targetPath
      if (!targetPath) {
        const dialogOptions: Electron.SaveDialogOptions = {
          title: '导出图片拼谱 PDF',
          defaultPath: join(input.defaultDir || app.getPath('documents'), `${sanitizeFileName(input.title)}.pdf`),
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

      await composePdf(input, targetPath)
      return { saved: true, filePath: targetPath, indexed: isPathAllowed(targetPath) }
    }
  )
}
