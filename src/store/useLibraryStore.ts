import { create } from 'zustand'
import type { AppInfo } from '@/types/api'
import type { LibraryFilter, LibraryScanResult, Song, SortKey, TypeFilter } from '@/types/song'

const FAVORITES_KEY = 'tabflow.favorites.v1'

function readFavorites(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

function writeFavorites(ids: Set<string>): void {
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...ids]))
  } catch {
    // 本地存不下收藏时忽略，不影响主流程。
  }
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return typeof error === 'string' ? error : '发生未知错误'
}

interface LibraryState {
  songs: Song[]
  folder: string | null
  isSample: boolean
  scannedAt: number | null
  selectedId: string | null
  query: string
  filter: LibraryFilter
  typeFilter: TypeFilter
  sort: SortKey
  scanning: boolean
  bootstrapping: boolean
  error: string | null
  appInfo: AppInfo | null
  previewText: string | null
  previewLoading: boolean
  previewError: string | null
  bootstrap: () => Promise<void>
  bindFolder: () => Promise<void>
  refresh: () => Promise<void>
  select: (songId: string) => void
  setQuery: (query: string) => void
  setFilter: (filter: LibraryFilter) => void
  setTypeFilter: (typeFilter: TypeFilter) => void
  setSort: (sort: SortKey) => void
  toggleFavorite: (songId: string) => void
  clearError: () => void
}

export const useLibraryStore = create<LibraryState>()((set, get) => {
  const loadPreview = async (songId: string): Promise<void> => {
    const song = get().songs.find((item) => item.id === songId)
    if (!song || song.sourceType !== 'chordpro') {
      set({ previewText: null, previewError: null, previewLoading: false })
      return
    }

    set({ previewLoading: true, previewError: null })
    try {
      const text = await window.api.library.readText(song.filePath)
      if (get().selectedId !== songId) return
      set({ previewText: text, previewLoading: false })
    } catch (error) {
      if (get().selectedId !== songId) return
      set({ previewText: null, previewError: toMessage(error), previewLoading: false })
    }
  }

  const applyScan = (result: LibraryScanResult): void => {
    const favorites = readFavorites()
    const songs = result.songs.map((song) => ({ ...song, favorite: favorites.has(song.id) }))
    const currentSelectedId = get().selectedId
    const selectedId = songs.some((song) => song.id === currentSelectedId)
      ? currentSelectedId
      : (songs[0]?.id ?? null)

    set({
      songs,
      folder: result.folder,
      isSample: result.isSample,
      scannedAt: result.scannedAt,
      selectedId,
      previewText: null,
      previewError: null,
      previewLoading: false
    })

    if (selectedId) {
      void loadPreview(selectedId)
    }
  }

  return {
    songs: [],
    folder: null,
    isSample: false,
    scannedAt: null,
    selectedId: null,
    query: '',
    filter: 'all',
    typeFilter: 'all',
    sort: 'title',
    scanning: false,
    bootstrapping: true,
    error: null,
    appInfo: null,
    previewText: null,
    previewLoading: false,
    previewError: null,

    bootstrap: async () => {
      try {
        const [appInfo, initial] = await Promise.all([
          window.api.system.info(),
          window.api.library.initial()
        ])
        set({ appInfo })
        if (initial) {
          applyScan(initial)
        }
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ bootstrapping: false })
      }
    },

    bindFolder: async () => {
      if (get().scanning) return
      set({ scanning: true, error: null })
      try {
        const result = await window.api.library.pickFolder()
        if (result) applyScan(result)
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ scanning: false })
      }
    },

    refresh: async () => {
      const folder = get().folder
      if (!folder || get().scanning) return
      set({ scanning: true, error: null })
      try {
        const result = await window.api.library.scan(folder)
        applyScan(result)
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ scanning: false })
      }
    },

    select: (songId) => {
      if (get().selectedId === songId) return
      set({ selectedId: songId })
      void loadPreview(songId)
    },

    setQuery: (query) => set({ query }),
    setFilter: (filter) => set({ filter }),
    setTypeFilter: (typeFilter) => set({ typeFilter }),
    setSort: (sort) => set({ sort }),

    toggleFavorite: (songId) => {
      const favorites = readFavorites()
      if (favorites.has(songId)) {
        favorites.delete(songId)
      } else {
        favorites.add(songId)
      }
      writeFavorites(favorites)
      set((state) => ({
        songs: state.songs.map((song) =>
          song.id === songId ? { ...song, favorite: favorites.has(songId) } : song
        )
      }))
    },

    clearError: () => set({ error: null })
  }
})
