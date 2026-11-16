import type { LibraryFilter, Song, SortKey, TypeFilter } from '@/types/song'

export interface SongFilterInput {
  songs: Song[]
  query: string
  filter: LibraryFilter
  typeFilter: TypeFilter
  sort: SortKey
  playlistSongIds?: string[]
}

export function filterSongs({
  songs,
  query,
  filter,
  typeFilter,
  sort,
  playlistSongIds = []
}: SongFilterInput): Song[] {
  const normalizedQuery = query.trim().toLowerCase()
  const playlistSet = filter === 'playlist' ? new Set(playlistSongIds) : null

  const visible = songs.filter((song) => {
    if (song.missing) return false
    if (filter === 'favorite' && !song.favorite) return false
    if (filter === 'recent' && !song.lastOpenedAt) return false
    if (playlistSet && !playlistSet.has(song.id)) return false
    if (typeFilter !== 'all' && song.sourceType !== typeFilter) return false
    if (!normalizedQuery) return true

    const haystack = [song.title, song.artist, song.key, song.fileName, ...song.tags]
      .join(' ')
      .toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  const sorted = [...visible]
  if (filter === 'playlist') {
    const order = new Map(playlistSongIds.map((songId, index) => [songId, index]))
    sorted.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  } else if (filter === 'recent') {
    sorted.sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
  } else if (sort === 'recent') {
    sorted.sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
  } else if (sort === 'updated') {
    sorted.sort((a, b) => b.updatedAt - a.updatedAt)
  } else {
    sorted.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'))
  }

  return sorted
}
