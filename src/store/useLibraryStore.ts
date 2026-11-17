import { create } from 'zustand'
import type { AppInfo } from '@/types/api'
import type {
  LibraryFilter,
  LibraryRoot,
  LibrarySnapshot,
  Playlist,
  Song,
  SongPatch,
  SortKey,
  TypeFilter
} from '@/types/song'

const FAVORITES_KEY = 'tabflow.favorites.v1'

let bootstrapStarted = false
let subscribed = false

function readLegacyFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return typeof error === 'string' ? error : '发生未知错误'
}

export interface SetlistTarget {
  mode: 'manage' | 'add'
  songId?: string
}

export type AppView = 'library' | 'studio' | 'img2pdf'

interface LibraryState {
  songs: Song[]
  roots: LibraryRoot[]
  playlists: Playlist[]
  folder: string | null
  isSample: boolean
  scannedAt: number | null
  selectedId: string | null
  query: string
  filter: LibraryFilter
  activePlaylistId: string | null
  typeFilter: TypeFilter
  sort: SortKey
  scanning: boolean
  bootstrapping: boolean
  error: string | null
  appInfo: AppInfo | null
  previewText: string | null
  previewLoading: boolean
  previewError: string | null
  metadataSongId: string | null
  setlist: SetlistTarget | null
  view: AppView
  studioSongId: string | null
  newSongOpen: boolean
  foldersOpen: boolean
  renameSongId: string | null
  bootstrap: () => Promise<void>
  applySnapshot: (snapshot: LibrarySnapshot) => void
  bindFolder: () => Promise<void>
  refresh: () => Promise<void>
  select: (songId: string) => void
  setQuery: (query: string) => void
  setFilter: (filter: LibraryFilter) => void
  setTypeFilter: (typeFilter: TypeFilter) => void
  setSort: (sort: SortKey) => void
  toggleFavorite: (songId: string) => Promise<void>
  updateSong: (songId: string, patch: SongPatch) => Promise<boolean>
  openPlaylist: (playlistId: string) => void
  createPlaylist: (name: string) => Promise<Playlist | null>
  renamePlaylist: (playlistId: string, name: string) => Promise<boolean>
  deletePlaylist: (playlistId: string) => Promise<boolean>
  addSongToPlaylist: (playlistId: string, songId: string) => Promise<void>
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<void>
  reorderPlaylist: (playlistId: string, songIds: string[]) => Promise<void>
  openMetadata: (songId: string) => void
  closeMetadata: () => void
  openSetlist: (target: SetlistTarget) => void
  closeSetlist: () => void
  openStudio: (songId?: string) => void
  closeStudio: () => void
  openNewSong: () => void
  closeNewSong: () => void
  openFolders: () => void
  closeFolders: () => void
  removeRoot: (rootId: string) => Promise<void>
  rescanRoot: (rootId: string) => Promise<void>
  renameRoot: (rootId: string, name: string) => Promise<boolean>
  openRenameSong: (songId: string) => void
  closeRenameSong: () => void
  renameSong: (
    songId: string,
    input: { title?: string; fileName?: string }
  ) => Promise<boolean>
  trashSongs: (songIds: string[]) => Promise<{
    removed: number
    failed: Array<{ fileName: string; message: string }>
  }>
  openImg2Pdf: () => void
  closeImg2Pdf: () => void
  clearError: () => void
}

function pickFolder(roots: LibraryRoot[]): string | null {
  const userRoot = [...roots].reverse().find((root) => !root.isSample)
  return userRoot?.path ?? roots.find((root) => root.isSample)?.path ?? null
}

function replacePlaylist(playlists: Playlist[], next: Playlist): Playlist[] {
  return playlists.map((playlist) => (playlist.id === next.id ? next : playlist))
}

export const useLibraryStore = create<LibraryState>()((set, get) => {
  const loadPreview = async (songId: string): Promise<void> => {
    const song = get().songs.find((item) => item.id === songId)
    if (!song || song.sourceType !== 'chordpro' || song.missing) {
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

  const applySnapshot = (snapshot: LibrarySnapshot): void => {
    const visibleSongs = snapshot.songs.filter((song) => !song.missing)
    const currentSelectedId = get().selectedId
    const stillSelected = visibleSongs.some((song) => song.id === currentSelectedId)
    const selectedId = stillSelected ? currentSelectedId : (visibleSongs[0]?.id ?? null)
    const selectedChanged = selectedId !== currentSelectedId

    set((state) => ({
      songs: snapshot.songs,
      roots: snapshot.roots,
      playlists: snapshot.playlists,
      folder: pickFolder(snapshot.roots),
      isSample: !snapshot.roots.some((root) => !root.isSample),
      scannedAt: snapshot.lastScanAt || null,
      scanning: snapshot.scanning,
      selectedId,
      metadataSongId:
        state.metadataSongId && snapshot.songs.some((song) => song.id === state.metadataSongId)
          ? state.metadataSongId
          : null,
      studioSongId:
        state.studioSongId && snapshot.songs.some((song) => song.id === state.studioSongId && !song.missing)
          ? state.studioSongId
          : null,
      renameSongId:
        state.renameSongId && snapshot.songs.some((song) => song.id === state.renameSongId)
          ? state.renameSongId
          : null,
      ...(selectedChanged
        ? { previewText: null, previewError: null, previewLoading: false }
        : {})
    }))

    if (selectedChanged && selectedId) {
      void loadPreview(selectedId)
    }
  }

  return {
    songs: [],
    roots: [],
    playlists: [],
    folder: null,
    isSample: false,
    scannedAt: null,
    selectedId: null,
    query: '',
    filter: 'all',
    activePlaylistId: null,
    typeFilter: 'all',
    sort: 'title',
    scanning: false,
    bootstrapping: true,
    error: null,
    appInfo: null,
    previewText: null,
    previewLoading: false,
    previewError: null,
    metadataSongId: null,
    setlist: null,
    view: 'library',
    studioSongId: null,
    newSongOpen: false,
    foldersOpen: false,
    renameSongId: null,

    bootstrap: async () => {
      if (bootstrapStarted) return
      bootstrapStarted = true

      if (!subscribed) {
        subscribed = true
        window.api.library.onChanged((snapshot) => get().applySnapshot(snapshot))
      }

      try {
        const [appInfo, initial] = await Promise.all([
          window.api.system.info(),
          window.api.library.initial()
        ])
        set({ appInfo })
        get().applySnapshot(initial)

        if (initial.favoritesMigrationPending) {
          const legacy = readLegacyFavorites()
          await window.api.library.migrateFavorites(legacy)
        }
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ bootstrapping: false })
      }
    },

    applySnapshot,

    bindFolder: async () => {
      if (get().scanning) return
      set({ scanning: true, error: null })
      try {
        const snapshot = await window.api.library.pickFolder()
        if (snapshot) get().applySnapshot(snapshot)
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ scanning: false })
      }
    },

    refresh: async () => {
      if (get().scanning) return
      set({ scanning: true, error: null })
      try {
        const snapshot = await window.api.library.refresh()
        get().applySnapshot(snapshot)
      } catch (error) {
        set({ error: toMessage(error) })
      } finally {
        set({ scanning: false })
      }
    },

    select: (songId) => {
      if (get().selectedId === songId) return
      const song = get().songs.find((item) => item.id === songId)
      if (!song || song.missing) return

      set({ selectedId: songId })
      void window.api.library.recordOpen(songId).catch(() => undefined)
      void loadPreview(songId)
    },

    setQuery: (query) => set({ query }),
    setFilter: (filter) => set({ filter, activePlaylistId: null, view: 'library' }),
    setTypeFilter: (typeFilter) => set({ typeFilter }),
    setSort: (sort) => set({ sort }),

    toggleFavorite: async (songId) => {
      const song = get().songs.find((item) => item.id === songId)
      if (!song) return

      const nextFavorite = !song.favorite
      set((state) => ({
        songs: state.songs.map((item) =>
          item.id === songId ? { ...item, favorite: nextFavorite } : item
        )
      }))

      try {
        const updated = await window.api.library.toggleFavorite(songId, nextFavorite)
        set((state) => ({
          songs: state.songs.map((item) => (item.id === songId ? updated : item))
        }))
      } catch (error) {
        set((state) => ({
          songs: state.songs.map((item) => (item.id === songId ? song : item)),
          error: toMessage(error)
        }))
      }
    },

    updateSong: async (songId, patch) => {
      try {
        const updated = await window.api.library.updateSong(songId, patch)
        set((state) => ({
          songs: state.songs.map((item) => (item.id === songId ? updated : item))
        }))
        return true
      } catch (error) {
        set({ error: toMessage(error) })
        return false
      }
    },

    openPlaylist: (playlistId) => {
      if (!get().playlists.some((playlist) => playlist.id === playlistId)) return
      set({ filter: 'playlist', activePlaylistId: playlistId, view: 'library' })
    },

    createPlaylist: async (name) => {
      try {
        const playlist = await window.api.playlists.create(name)
        set((state) => ({ playlists: [...state.playlists, playlist] }))
        return playlist
      } catch (error) {
        set({ error: toMessage(error) })
        return null
      }
    },

    renamePlaylist: async (playlistId, name) => {
      try {
        const playlist = await window.api.playlists.rename(playlistId, name)
        set((state) => ({ playlists: replacePlaylist(state.playlists, playlist) }))
        return true
      } catch (error) {
        set({ error: toMessage(error) })
        return false
      }
    },

    deletePlaylist: async (playlistId) => {
      try {
        await window.api.playlists.remove(playlistId)
        set((state) => ({
          playlists: state.playlists.filter((playlist) => playlist.id !== playlistId),
          ...(state.activePlaylistId === playlistId
            ? { activePlaylistId: null, filter: 'all' as LibraryFilter }
            : {})
        }))
        return true
      } catch (error) {
        set({ error: toMessage(error) })
        return false
      }
    },

    addSongToPlaylist: async (playlistId, songId) => {
      try {
        const playlist = await window.api.playlists.addSong(playlistId, songId)
        set((state) => ({ playlists: replacePlaylist(state.playlists, playlist) }))
      } catch (error) {
        set({ error: toMessage(error) })
      }
    },

    removeSongFromPlaylist: async (playlistId, songId) => {
      try {
        const playlist = await window.api.playlists.removeSong(playlistId, songId)
        set((state) => ({ playlists: replacePlaylist(state.playlists, playlist) }))
      } catch (error) {
        set({ error: toMessage(error) })
      }
    },

    reorderPlaylist: async (playlistId, songIds) => {
      const previous = get().playlists.find((playlist) => playlist.id === playlistId)
      if (!previous) return

      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === playlistId ? { ...playlist, songIds } : playlist
        )
      }))

      try {
        const playlist = await window.api.playlists.reorder(playlistId, songIds)
        set((state) => ({ playlists: replacePlaylist(state.playlists, playlist) }))
      } catch (error) {
        set((state) => ({
          playlists: replacePlaylist(state.playlists, previous),
          error: toMessage(error)
        }))
      }
    },

    openMetadata: (songId) => set({ metadataSongId: songId }),
    closeMetadata: () => set({ metadataSongId: null }),
    openSetlist: (target) => set({ setlist: target }),
    closeSetlist: () => set({ setlist: null }),

    openStudio: (songId) => {
      const state = get()
      const preferred = songId ?? state.selectedId
      const target =
        state.songs.find(
          (song) => song.id === preferred && song.sourceType === 'chordpro' && !song.missing
        ) ?? state.songs.find((song) => song.sourceType === 'chordpro' && !song.missing)

      if (!target) {
        set({ error: '还没有可编辑的 ChordPro 曲谱' })
        return
      }

      set({ view: 'studio', studioSongId: target.id, selectedId: target.id })
    },

    closeStudio: () => set({ view: 'library' }),
    openNewSong: () => set({ newSongOpen: true }),
    closeNewSong: () => set({ newSongOpen: false }),

    openFolders: () => set({ foldersOpen: true }),
    closeFolders: () => set({ foldersOpen: false }),

    openRenameSong: (songId) => set({ renameSongId: songId }),
    closeRenameSong: () => set({ renameSongId: null }),

    renameSong: async (songId, input) => {
      try {
        const snapshot = await window.api.library.renameSong(songId, input)
        get().applySnapshot(snapshot)
        set({ renameSongId: null })
        return true
      } catch (error) {
        set({ error: toMessage(error) })
        return false
      }
    },

    renameRoot: async (rootId, name) => {
      try {
        const snapshot = await window.api.library.renameRoot(rootId, name)
        get().applySnapshot(snapshot)
        return true
      } catch (error) {
        set({ error: toMessage(error) })
        return false
      }
    },

    removeRoot: async (rootId) => {
      try {
        const snapshot = await window.api.library.removeRoot(rootId)
        get().applySnapshot(snapshot)
      } catch (error) {
        set({ error: toMessage(error) })
      }
    },

    rescanRoot: async (rootId) => {
      try {
        const snapshot = await window.api.library.rescanRoot(rootId)
        get().applySnapshot(snapshot)
      } catch (error) {
        set({ error: toMessage(error) })
      }
    },

    trashSongs: async (songIds) => {
      try {
        const result = await window.api.library.trashSongs(songIds)
        get().applySnapshot(result.snapshot)
        if (result.failed.length > 0) {
          const first = result.failed[0]
          set({
            error: `${result.failed.length} 个文件未能移入回收站：${first.fileName}（${first.message}）`
          })
        }
        return { removed: result.removed, failed: result.failed }
      } catch (error) {
        const message = toMessage(error)
        set({ error: message })
        return { removed: 0, failed: [{ fileName: '', message }] }
      }
    },
    openImg2Pdf: () => set({ view: 'img2pdf' }),
    closeImg2Pdf: () => set({ view: 'library' }),
    clearError: () => set({ error: null })
  }
})
