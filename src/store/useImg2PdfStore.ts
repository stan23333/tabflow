import { create } from 'zustand'
import type { ImportedImage, Img2PdfLayout, Img2PdfQuality } from '@/types/api'

export interface Img2PdfItem extends ImportedImage {
  rotation: 0 | 90 | 180 | 270
}

function normalizeRotation(value: number): 0 | 90 | 180 | 270 {
  const normalized = ((value % 360) + 360) % 360
  if (normalized === 90 || normalized === 180 || normalized === 270) return normalized
  return 0
}

function isBlobUrl(url: string): boolean {
  return url.startsWith('blob:')
}

interface Img2PdfState {
  items: Img2PdfItem[]
  title: string
  artist: string
  layout: Img2PdfLayout
  quality: Img2PdfQuality
  addItems: (images: ImportedImage[]) => number
  addBlobItems: (images: Array<Omit<Img2PdfItem, 'rotation'>>) => number
  removeItem: (id: string) => void
  rotateItem: (id: string, delta: number) => void
  reorder: (activeId: string, overId: string) => void
  setTitle: (title: string) => void
  setArtist: (artist: string) => void
  setLayout: (layout: Img2PdfLayout) => void
  setQuality: (quality: Img2PdfQuality) => void
  reset: () => void
}

export const useImg2PdfStore = create<Img2PdfState>()((set, get) => {
  const append = (incoming: Img2PdfItem[]): number => {
    const current = get().items
    const seen = new Set(current.map((item) => (item.filePath ? item.filePath.toLowerCase() : item.id)))
    const next = [...current]

    for (const item of incoming) {
      const key = item.filePath ? item.filePath.toLowerCase() : item.id
      if (seen.has(key)) continue
      seen.add(key)
      next.push(item)
      if (next.length >= 50) break
    }

    const added = next.length - current.length
    set({ items: next })
    return added
  }

  return {
    items: [],
    title: '',
    artist: '',
    layout: 'a4',
    quality: 'jpeg',

    addItems: (images) =>
      append(
        images.map((image) => ({
          ...image,
          rotation: 0
        }))
      ),

    addBlobItems: (images) =>
      append(
        images.map((image) => ({
          ...image,
          rotation: 0
        }))
      ),

    removeItem: (id) => {
      const item = get().items.find((candidate) => candidate.id === id)
      if (item && isBlobUrl(item.url)) URL.revokeObjectURL(item.url)
      set((state) => ({ items: state.items.filter((candidate) => candidate.id !== id) }))
    },

    rotateItem: (id, delta) => {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id ? { ...item, rotation: normalizeRotation(item.rotation + delta) } : item
        )
      }))
    },

    reorder: (activeId, overId) => {
      const items = [...get().items]
      const from = items.findIndex((item) => item.id === activeId)
      const to = items.findIndex((item) => item.id === overId)
      if (from < 0 || to < 0 || from === to) return
      const [moved] = items.splice(from, 1)
      items.splice(to, 0, moved)
      set({ items })
    },

    setTitle: (title) => set({ title }),
    setArtist: (artist) => set({ artist }),
    setLayout: (layout) => set({ layout }),
    setQuality: (quality) => set({ quality }),

    reset: () => {
      for (const item of get().items) {
        if (isBlobUrl(item.url)) URL.revokeObjectURL(item.url)
      }
      set({ items: [], title: '', artist: '', layout: 'a4', quality: 'jpeg' })
    }
  }
})
