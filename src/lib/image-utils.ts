import type { Img2PdfPageData, Img2PdfQuality } from '@/types/api'

const MAX_DIMENSION = 6000

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片解码失败'))
    image.src = url
  })
}

/** 在 canvas 上旋转图片并编码成 PDF 可嵌入的 JPEG/PNG 字节。 */
export async function imageToPdfPage(
  url: string,
  rotation: number,
  quality: Img2PdfQuality
): Promise<Img2PdfPageData> {
  const image = await loadImage(url)
  const normalized = ((rotation % 360) + 360) % 360
  const swap = normalized === 90 || normalized === 270
  const naturalWidth = image.naturalWidth || image.width
  const naturalHeight = image.naturalHeight || image.height
  if (!naturalWidth || !naturalHeight) throw new Error('图片尺寸无效')

  const longest = swap ? Math.max(naturalHeight, naturalWidth) : Math.max(naturalWidth, naturalHeight)
  const scale = Math.min(1, MAX_DIMENSION / longest)
  const drawWidth = Math.max(1, Math.round(naturalWidth * scale))
  const drawHeight = Math.max(1, Math.round(naturalHeight * scale))
  const canvasWidth = swap ? drawHeight : drawWidth
  const canvasHeight = swap ? drawWidth : drawHeight

  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建画布')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvasWidth, canvasHeight)
  context.translate(canvasWidth / 2, canvasHeight / 2)
  context.rotate((normalized * Math.PI) / 180)
  context.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)

  const mime = quality === 'png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, mime, quality === 'jpeg' ? 0.85 : undefined)
  })
  if (!blob) throw new Error('图片编码失败')

  return {
    data: await blob.arrayBuffer(),
    width: canvasWidth,
    height: canvasHeight,
    format: quality === 'png' ? 'png' : 'jpeg'
  }
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}
