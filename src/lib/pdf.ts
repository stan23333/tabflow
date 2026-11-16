import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const assetBase = new URL('pdfjs/', document.baseURI)

/** 静态复制到 out/renderer/pdfjs 下，见 electron.vite.config.ts。 */
export const pdfCmapUrl = new URL('cmaps/', assetBase).href
export const pdfStandardFontsUrl = new URL('standard_fonts/', assetBase).href

/** 把磁盘路径转成 local-file:// URL；协议由主进程白名单校验。 */
export function pdfFileUrl(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const withLeadingSlash = normalized.startsWith('/') ? normalized : `/${normalized}`
  // 固定 host，避免 Windows 盘符被 URL 解析成 host（local-file://c/...）。
  return `local-file://file${encodeURI(withLeadingSlash)}`
}

export function createPdfLoadingTask(filePath: string): ReturnType<typeof pdfjs.getDocument> {
  return pdfjs.getDocument({
    url: pdfFileUrl(filePath),
    cMapUrl: pdfCmapUrl,
    cMapPacked: true,
    standardFontDataUrl: pdfStandardFontsUrl,
    useSystemFonts: true
  })
}

export type { PDFDocumentProxy, PDFPageProxy, RenderTask }
