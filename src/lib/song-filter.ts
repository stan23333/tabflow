import type { LibraryFilter, Song, SortKey, TypeFilter } from '@/types/song'

export interface SongFilterInput {
  songs: Song[]
  query: string
  filter: LibraryFilter
  typeFilter: TypeFilter
  sort: SortKey
}

export function filterSongs({ songs, query, filter, typeFilter, sort }: SongFilterInput): Song[] {
  const normalizedQuery = query.trim().toLowerCase()

  const visible = songs.filter((song) => {
    if (filter === 'favorite' && !song.favorite) return false
    if (typeFilter !== 'all' && song.sourceType !== typeFilter) return false
    if (!normalizedQuery) return true

    const haystack = [song.title, song.artist, song.key, song.fileName, ...song.tags]
      .join(' ')
      .toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  const sorted = [...visible]
  if (filter === 'recent' || sort === 'updated') {
    sorted.sort((a, b) => b.updatedAt - a.updatedAt)
  } else {
    sorted.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'))
  }

  return sorted
}
