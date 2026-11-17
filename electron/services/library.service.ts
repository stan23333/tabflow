import { createHash } from 'node:crypto'
import { open, readdir, readFile, stat, writeFile, rename, unlink } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { shell } from 'electron'
import { watch } from 'chokidar'
import type { FSWatcher } from 'chokidar'
import { ChordProParser } from 'chordsheetjs'
import { v4 as uuidv4 } from 'uuid'
import type {
  LibraryRoot,
  LibrarySnapshot,
  Playlist,
  ReadingPosition,
  Song,
  SongPatch,
  SongSourceType
} from '../../src/types/song'
import {
  flushDatabase,
  getDatabase,
  getDatabasePath,
  initDatabase,
  touchDatabase,
  type StoredSong
} from './database.service'

const CHORDPRO_EXTENSIONS = new Set(['.pro', '.cho', '.chordpro', '.chopro', '.crd'])
const PDF_EXTENSIONS = new Set(['.pdf'])
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'])
const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', 'out', 'release', 'dist', '.vite', '.idea', '.vscode'])
const MAX_SCAN_ENTRIES = 20000
const MAX_PARSE_BYTES = 2 * 1024 * 1024
const MAX_TEXT_BYTES = 4 * 1024 * 1024
const HASH_PREFIX_BYTES = 128 * 1024
const ORPHAN_TTL_MS = 30 * 24 * 60 * 60 * 1000
const RENAME_WINDOW_MS = 10_000
const WATCH_DEBOUNCE_MS = 300
const EMIT_THROTTLE_MS = 200

const SAMPLE_ROOT_ID = 'built-in-samples'

type FileMeta = Pick<Song, 'title' | 'artist' | 'key' | 'capo' | 'bpm' | 'tags'>
type WatchKind = 'upsert' | 'remove'

interface WatchOperation {
  kind: WatchKind
  path: string
}

interface RenameCandidate {
  songId: string
  size: number
  hash: string
  at: number
}

/** 已绑定曲库根目录，`local-file://` 协议只允许读取这些目录内的文件。 */
const allowedRoots = new Set<string>()
const watchers = new Map<string, FSWatcher>()
const listeners = new Set<(snapshot: LibrarySnapshot) => void>()

let scanning = false
let lastScanAt = 0
let emitTimer: NodeJS.Timeout | null = null
let pendingTimer: NodeJS.Timeout | null = null
const pendingOperations = new Map<string, WatchOperation>()
let recentRemovals: RenameCandidate[] = []

let taskChain: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = taskChain.then(task, task)
  taskChain = result.catch(() => undefined)
  return result
}

function normalizeForCompare(target: string): string {
  const absolute = resolve(target)
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute
}

function samePath(left: string, right: string): boolean {
  return normalizeForCompare(left) === normalizeForCompare(right)
}

function isUnderRoot(target: string, root: string): boolean {
  const normalizedTarget = normalizeForCompare(target)
  const normalizedRoot = normalizeForCompare(root)
  if (normalizedTarget === normalizedRoot) return true
  return normalizedTarget.startsWith(normalizedRoot.endsWith(sep) ? normalizedRoot : `${normalizedRoot}${sep}`)
}

function findRootForPath(filePath: string): LibraryRoot | null {
  return getDatabase().roots.find((root) => isUnderRoot(filePath, root.path)) ?? null
}

export function allowRoot(root: string): void {
  allowedRoots.add(normalizeForCompare(root))
}

export function isPathAllowed(target: string): boolean {
  const normalized = normalizeForCompare(target)
  for (const root of allowedRoots) {
    if (normalized === root) return true
    if (normalized.startsWith(root.endsWith(sep) ? root : `${root}${sep}`)) return true
  }
  return false
}

function detectSourceType(filePath: string): SongSourceType | null {
  const ext = extname(filePath).toLowerCase()
  if (CHORDPRO_EXTENSIONS.has(ext)) return 'chordpro'
  if (PDF_EXTENSIONS.has(ext)) return 'pdf'
  if (IMAGE_EXTENSIONS.has(ext)) return 'image'
  return null
}

function isTextSource(filePath: string): boolean {
  return CHORDPRO_EXTENSIONS.has(extname(filePath).toLowerCase())
}

function isIgnoredUnder(target: string, rootPath: string): boolean {
  const relative = target.slice(rootPath.length).replace(/^[\\/]+/, '')
  const segments = relative.split(/[\\/]/).filter(Boolean)
  return segments.some((segment) => segment.startsWith('.') || IGNORED_DIRECTORIES.has(segment))
}

function readMetadata(parsed: ReturnType<ChordProParser['parse']>, name: string): string {
  const value = parsed.metadata.getSingleMetadataValue(name)
  return typeof value === 'string' ? value.trim() : ''
}

function toPositiveInt(value: string, fallback: number | null): number | null {
  const parsed = Number.parseInt(value.replace(/[^\d-]/g, ''), 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return parsed
}

function splitTags(value: string): string[] {
  return value
    .split(/[,;/|、]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12)
}

function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '')
}

async function parseChordProMeta(filePath: string, fileName: string): Promise<FileMeta> {
  const fallback: FileMeta = {
    title: titleFromFileName(fileName),
    artist: '未知歌手',
    key: '',
    capo: 0,
    bpm: null,
    tags: []
  }

  try {
    const fileStat = await stat(filePath)
    if (fileStat.size > MAX_PARSE_BYTES) return fallback

    const raw = await readFile(filePath, 'utf8')
    const parsed = new ChordProParser().parse(raw.replace(/^\uFEFF/, ''))
    return {
      title: readMetadata(parsed, 'title') || fallback.title,
      artist: readMetadata(parsed, 'artist') || fallback.artist,
      key: readMetadata(parsed, 'key'),
      capo: toPositiveInt(readMetadata(parsed, 'capo'), 0) ?? 0,
      bpm: toPositiveInt(readMetadata(parsed, 'tempo'), null),
      tags: splitTags([readMetadata(parsed, 'tags'), readMetadata(parsed, 'tag')].filter(Boolean).join(','))
    }
  } catch {
    return fallback
  }
}

function buildSongId(filePath: string): string {
  return createHash('sha1').update(normalizeForCompare(filePath)).digest('hex').slice(0, 16)
}

async function hashFilePrefix(filePath: string): Promise<string | null> {
  try {
    const handle = await open(filePath, 'r')
    try {
      const buffer = Buffer.alloc(HASH_PREFIX_BYTES)
      const { bytesRead } = await handle.read(buffer, 0, HASH_PREFIX_BYTES, 0)
      return createHash('sha1').update(buffer.subarray(0, bytesRead)).digest('hex')
    } finally {
      await handle.close()
    }
  } catch {
    return null
  }
}

function titleFor(sourceType: SongSourceType, fileName: string, meta: FileMeta | null): Pick<Song, 'title' | 'artist' | 'key' | 'capo' | 'bpm' | 'tags'> {
  if (sourceType === 'chordpro' && meta) return meta
  return {
    title: titleFromFileName(fileName),
    artist: '未知歌手',
    key: '',
    capo: 0,
    bpm: null,
    tags: []
  }
}

function createStoredSong(
  filePath: string,
  fileName: string,
  sourceType: SongSourceType,
  info: { size: number; mtimeMs: number },
  hash: string | null,
  meta: FileMeta | null,
  root: LibraryRoot
): StoredSong {
  const base = titleFor(sourceType, fileName, meta)
  const id = buildSongId(filePath)
  return {
    id,
    filePath,
    fileName,
    sourceType,
    ...base,
    favorite: getDatabase().pendingFavorites.includes(id),
    fileSize: info.size,
    updatedAt: info.mtimeMs,
    addedAt: Date.now(),
    isSample: root.isSample,
    lastOpenedAt: null,
    practiceCount: 0,
    missing: false,
    contentHash: hash,
    missingAt: null,
    userEdited: false
  }
}

function applyFileToSong(
  song: StoredSong,
  filePath: string,
  fileName: string,
  sourceType: SongSourceType,
  info: { size: number; mtimeMs: number },
  hash: string | null,
  meta: FileMeta | null,
  root: LibraryRoot
): void {
  song.filePath = filePath
  song.fileName = fileName
  song.sourceType = sourceType
  song.fileSize = info.size
  song.updatedAt = info.mtimeMs
  song.contentHash = hash
  song.isSample = root.isSample
  song.missing = false
  song.missingAt = null

  if (!song.userEdited) {
    Object.assign(song, titleFor(sourceType, fileName, meta))
  }
}

function publicSong(song: StoredSong): Song {
  return {
    id: song.id,
    filePath: song.filePath,
    fileName: song.fileName,
    sourceType: song.sourceType,
    title: song.title,
    artist: song.artist,
    key: song.key,
    capo: song.capo,
    bpm: song.bpm,
    tags: song.tags,
    favorite: song.favorite,
    fileSize: song.fileSize,
    updatedAt: song.updatedAt,
    addedAt: song.addedAt,
    isSample: song.isSample,
    lastOpenedAt: song.lastOpenedAt,
    practiceCount: song.practiceCount,
    missing: song.missing
  }
}

export function getLibrarySnapshot(): LibrarySnapshot {
  const database = getDatabase()
  return {
    songs: database.songs.map(publicSong),
    roots: database.roots.map((root) => ({ ...root })),
    playlists: database.playlists.map((playlist) => ({ ...playlist, songIds: [...playlist.songIds] })),
    scanning,
    favoritesMigrationPending: !database.favoritesMigrated,
    lastScanAt
  }
}

export function subscribeLibrary(listener: (snapshot: LibrarySnapshot) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emitNow(): void {
  if (emitTimer) {
    clearTimeout(emitTimer)
    emitTimer = null
  }
  const snapshot = getLibrarySnapshot()
  for (const listener of listeners) {
    try {
      listener(snapshot)
    } catch (error) {
      console.error('[tabflow] 索引订阅回调失败', error)
    }
  }
}

function emitLibraryChange(immediate = false): void {
  if (immediate) {
    emitNow()
    return
  }
  if (emitTimer) return
  emitTimer = setTimeout(() => {
    emitTimer = null
    emitNow()
  }, EMIT_THROTTLE_MS)
}

function purgeExpiredOrphans(): void {
  const database = getDatabase()
  const now = Date.now()
  const expired = new Set(
    database.songs
      .filter((song) => song.missing && song.missingAt !== null && now - song.missingAt > ORPHAN_TTL_MS)
      .map((song) => song.id)
  )
  if (expired.size === 0) return

  database.songs = database.songs.filter((song) => !expired.has(song.id))
  for (const playlist of database.playlists) {
    playlist.songIds = playlist.songIds.filter((songId) => !expired.has(songId))
  }
  touchDatabase()
}

async function scanRoot(root: LibraryRoot): Promise<void> {
  let entries
  try {
    entries = await readdir(root.path, { recursive: true, withFileTypes: true })
  } catch (error) {
    console.error(`[tabflow] 无法读取曲库目录：${root.path}`, error)
    return
  }

  const database = getDatabase()
  const existingByPath = new Map<string, StoredSong>()
  for (const song of database.songs) {
    if (isUnderRoot(song.filePath, root.path)) {
      existingByPath.set(normalizeForCompare(song.filePath), song)
    }
  }

  const seen = new Set<string>()
  const pendingCreates: StoredSong[] = []

  for (const entry of entries.slice(0, MAX_SCAN_ENTRIES)) {
    if (entry.isDirectory()) continue
    if (entry.name.startsWith('.')) continue

    const parentPath = entry.parentPath || root.path
    const filePath = join(parentPath, entry.name)
    if (isIgnoredUnder(filePath, root.path)) continue

    const sourceType = detectSourceType(entry.name)
    if (!sourceType) continue

    const key = normalizeForCompare(filePath)
    seen.add(key)
    const existing = existingByPath.get(key)

    try {
      const info = await stat(filePath)
      if (existing && !existing.missing && existing.fileSize === info.size && existing.updatedAt === info.mtimeMs) {
        continue
      }

      const hash = await hashFilePrefix(filePath)
      const meta = sourceType === 'chordpro' ? await parseChordProMeta(filePath, entry.name) : null

      if (existing) {
        applyFileToSong(existing, filePath, entry.name, sourceType, info, hash, meta, root)
      } else {
        pendingCreates.push(createStoredSong(filePath, entry.name, sourceType, info, hash, meta, root))
      }
    } catch {
      // 文件在扫描过程中被删除或无权限，跳过即可。
    }
  }

  const missing = [...existingByPath.values()].filter(
    (song) => !seen.has(normalizeForCompare(song.filePath)) && !song.missing
  )
  const matched = new Set<string>()

  for (const candidate of pendingCreates) {
    const renamed = missing.find(
      (song) =>
        !matched.has(song.id) &&
        song.contentHash !== null &&
        candidate.contentHash !== null &&
        song.fileSize === candidate.fileSize &&
        song.contentHash === candidate.contentHash
    )

    if (renamed) {
      matched.add(renamed.id)
      renamed.filePath = candidate.filePath
      renamed.fileName = candidate.fileName
      renamed.sourceType = candidate.sourceType
      renamed.fileSize = candidate.fileSize
      renamed.updatedAt = candidate.updatedAt
      renamed.contentHash = candidate.contentHash
      renamed.isSample = candidate.isSample
      renamed.missing = false
      renamed.missingAt = null
      if (!renamed.userEdited) {
        renamed.title = candidate.title
        renamed.artist = candidate.artist
        renamed.key = candidate.key
        renamed.capo = candidate.capo
        renamed.bpm = candidate.bpm
        renamed.tags = [...candidate.tags]
      }
    } else {
      database.songs.push(candidate)
    }
  }

  for (const song of missing) {
    if (matched.has(song.id)) continue
    song.missing = true
    song.missingAt = Date.now()
  }

  root.lastScanAt = Date.now()
  touchDatabase()
}

async function scanAllRoots(): Promise<void> {
  const startedAt = Date.now()
  scanning = true
  emitLibraryChange(true)
  try {
    for (const root of getDatabase().roots) {
      await scanRoot(root)
    }
    lastScanAt = Date.now()
    touchDatabase()
  } finally {
    scanning = false
    const database = getDatabase()
    if (database.pendingFavorites.length > 0) {
      database.pendingFavorites = []
      touchDatabase()
    }
    console.log(
      `[tabflow] 曲库扫描完成：${database.roots.length} 个目录，${database.songs.length} 条记录，用时 ${Date.now() - startedAt}ms`
    )
    emitLibraryChange(true)
  }
}

function startWatcher(rootPath: string): void {
  const key = normalizeForCompare(rootPath)
  if (watchers.has(key)) return

  const watcher = watch(rootPath, {
    ignoreInitial: true,
    followSymlinks: false,
    awaitWriteFinish: { stabilityThreshold: 400, pollInterval: 100 },
    ignored: (target: string) => isIgnoredUnder(target, rootPath)
  })

  watcher.on('add', (filePath: string) => queueWatchOperation('upsert', filePath))
  watcher.on('change', (filePath: string) => queueWatchOperation('upsert', filePath))
  watcher.on('unlink', (filePath: string) => queueWatchOperation('remove', filePath))
  watcher.on('error', (error: unknown) => console.error(`[tabflow] 文件监听失败：${rootPath}`, error))

  watchers.set(key, watcher)
}

function queueWatchOperation(kind: WatchKind, filePath: string): void {
  if (!detectSourceType(filePath)) return
  const root = findRootForPath(filePath)
  if (!root || isIgnoredUnder(filePath, root.path)) return

  pendingOperations.set(normalizeForCompare(filePath), { kind, path: filePath })
  if (pendingTimer) clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => {
    pendingTimer = null
    const operations = [...pendingOperations.values()]
    pendingOperations.clear()
    void enqueue(() => processWatchBatch(operations)).catch((error: unknown) => {
      console.error('[tabflow] 处理文件变更失败', error)
    })
  }, WATCH_DEBOUNCE_MS)
}

function pruneRenameCandidates(): void {
  const cutoff = Date.now() - RENAME_WINDOW_MS
  recentRemovals = recentRemovals.filter((candidate) => candidate.at >= cutoff)
}

function findRenameCandidate(size: number, hash: string | null): StoredSong | null {
  if (!hash) return null
  pruneRenameCandidates()

  for (const candidate of recentRemovals) {
    if (candidate.size !== size || candidate.hash !== hash) continue
    const song = getDatabase().songs.find((item) => item.id === candidate.songId)
    if (song?.missing) return song
  }
  return null
}

async function upsertFromWatcher(filePath: string): Promise<void> {
  const root = findRootForPath(filePath)
  if (!root) return

  const fileName = basename(filePath)
  const sourceType = detectSourceType(fileName)
  if (!sourceType) return

  const database = getDatabase()
  const info = await stat(filePath)
  const hash = await hashFilePrefix(filePath)
  const meta = sourceType === 'chordpro' ? await parseChordProMeta(filePath, fileName) : null

  const existing = database.songs.find((song) => samePath(song.filePath, filePath))
  if (existing) {
    applyFileToSong(existing, filePath, fileName, sourceType, info, hash, meta, root)
    touchDatabase()
    return
  }

  const renamed = findRenameCandidate(info.size, hash)
  if (renamed) {
    applyFileToSong(renamed, filePath, fileName, sourceType, info, hash, meta, root)
    recentRemovals = recentRemovals.filter((candidate) => candidate.songId !== renamed.id)
    touchDatabase()
    return
  }

  database.songs.push(createStoredSong(filePath, fileName, sourceType, info, hash, meta, root))
  touchDatabase()
}

async function processWatchBatch(operations: WatchOperation[]): Promise<void> {
  const database = getDatabase()
  let changed = false

  for (const operation of operations) {
    if (operation.kind !== 'remove') continue
    const song = database.songs.find((item) => samePath(item.filePath, operation.path))
    if (!song || song.missing) continue

    song.missing = true
    song.missingAt = Date.now()
    if (song.contentHash) {
      recentRemovals.push({
        songId: song.id,
        size: song.fileSize,
        hash: song.contentHash,
        at: Date.now()
      })
    }
    changed = true
  }

  for (const operation of operations) {
    if (operation.kind !== 'upsert') continue
    try {
      await upsertFromWatcher(operation.path)
      changed = true
    } catch {
      // 文件可能已被再次移动；下一次事件会补上。
    }
  }

  if (changed) {
    touchDatabase()
    emitLibraryChange()
  }
}

export async function initLibrary(samplesDirectory: string): Promise<void> {
  await initDatabase()
  const database = getDatabase()

  purgeExpiredOrphans()

  if (!database.roots.some((root) => root.isSample)) {
    database.roots.push({
      id: SAMPLE_ROOT_ID,
      path: samplesDirectory,
      isSample: true,
      addedAt: Date.now(),
      lastScanAt: 0
    })
    touchDatabase()
  }

  for (const root of database.roots) {
    allowRoot(root.path)
    startWatcher(root.path)
    lastScanAt = Math.max(lastScanAt, root.lastScanAt)
  }

  // 先让界面拿到旧索引，再后台补扫；避免 500 个文件挡住窗口。
  void enqueue(scanAllRoots).catch((error: unknown) => {
    console.error('[tabflow] 启动扫描失败', error)
  })
}

export async function refreshLibrary(): Promise<LibrarySnapshot> {
  await enqueue(scanAllRoots)
  return getLibrarySnapshot()
}

export async function addLibraryRoot(folder: string): Promise<LibrarySnapshot> {
  const absolute = resolve(folder)
  const database = getDatabase()

  const existing = database.roots.find((item) => samePath(item.path, absolute))
  if (!existing) {
    // 新目录若已被某个已绑定目录包含，直接复用，不再重复扫描。
    const container = database.roots.find((item) => isUnderRoot(absolute, item.path))
    if (container) {
      throw new Error(`该目录已包含在「${container.path}」中`)
    }

    // 新目录是已有用户目录的父级：合并子目录，避免同一文件被扫两次。
    const nested = database.roots.filter(
      (item) => !item.isSample && isUnderRoot(item.path, absolute)
    )
    for (const child of nested) {
      const key = normalizeForCompare(child.path)
      const watcher = watchers.get(key)
      if (watcher) {
        await watcher.close()
        watchers.delete(key)
      }
    }
    if (nested.length > 0) {
      database.roots = database.roots.filter((item) => !nested.includes(item))
      touchDatabase()
    }
  }

  const root =
    existing ??
    {
      id: uuidv4(),
      path: absolute,
      isSample: false,
      addedAt: Date.now(),
      lastScanAt: 0
    }
  if (!existing) database.roots.push(root)

  allowRoot(absolute)
  startWatcher(absolute)

  const target = root
  await enqueue(async () => {
    await scanRoot(target)
    lastScanAt = Date.now()
    touchDatabase()
  })

  emitLibraryChange(true)
  return getLibrarySnapshot()
}

/** 解绑目录：只从索引移除曲目，不碰磁盘文件；收藏 / 歌单 / 练习记录保留可恢复。 */
export async function removeLibraryRoot(rootId: string): Promise<LibrarySnapshot> {
  const database = getDatabase()
  const root = database.roots.find((item) => item.id === rootId)
  if (!root) throw new Error('目录不存在')
  if (root.isSample) throw new Error('内置示例曲库不能移除')

  const key = normalizeForCompare(root.path)
  const watcher = watchers.get(key)
  if (watcher) {
    await watcher.close()
    watchers.delete(key)
  }
  allowedRoots.delete(key)

  database.roots = database.roots.filter((item) => item.id !== rootId)

  // 仍被其它目录覆盖的曲目保留（父子目录合并的情况）。
  const removedIds = new Set(
    database.songs
      .filter(
        (song) =>
          isUnderRoot(song.filePath, root.path) &&
          !database.roots.some((other) => isUnderRoot(song.filePath, other.path))
      )
      .map((song) => song.id)
  )

  if (removedIds.size > 0) {
    database.songs = database.songs.filter((song) => !removedIds.has(song.id))
    for (const playlist of database.playlists) {
      playlist.songIds = playlist.songIds.filter((songId) => !removedIds.has(songId))
    }
    database.pendingFavorites = database.pendingFavorites.filter((songId) => !removedIds.has(songId))
  }

  touchDatabase()
  emitLibraryChange(true)
  return getLibrarySnapshot()
}

/** 只重扫某个目录。 */
export async function refreshLibraryRoot(rootId: string): Promise<LibrarySnapshot> {
  const root = getDatabase().roots.find((item) => item.id === rootId)
  if (!root) throw new Error('目录不存在')

  await enqueue(async () => {
    await scanRoot(root)
    lastScanAt = Date.now()
    touchDatabase()
  })

  emitLibraryChange(true)
  return getLibrarySnapshot()
}

export interface TrashSongsResult {
  snapshot: LibrarySnapshot
  removed: number
  failed: Array<{ fileName: string; message: string }>
}
/**
 * 删除曲目：文件移到系统回收站（Windows 回收站 / macOS 废纸篓），
 * 再从索引与歌单里移除。应用本身不管理回收站。
 */
export async function trashSongs(songIds: string[]): Promise<TrashSongsResult> {
  const database = getDatabase()
  const failed: TrashSongsResult['failed'] = []
  const removed = new Set<string>()

  for (const songId of songIds) {
    const song = database.songs.find((item) => item.id === songId)
    if (!song) continue

    if (!song.missing) {
      try {
        await shell.trashItem(song.filePath)
      } catch (error) {
        failed.push({
          fileName: song.fileName,
          message: error instanceof Error ? error.message : '移入回收站失败'
        })
        continue
      }
    }

    removed.add(song.id)
  }

  if (removed.size > 0) {
    database.songs = database.songs.filter((song) => !removed.has(song.id))
    for (const playlist of database.playlists) {
      playlist.songIds = playlist.songIds.filter((songId) => !removed.has(songId))
    }
    database.pendingFavorites = database.pendingFavorites.filter((songId) => !removed.has(songId))

    const positions = readingPositionStore()
    let positionsChanged = false
    for (const songId of removed) {
      if (positions[songId]) {
        delete positions[songId]
        positionsChanged = true
      }
    }
    if (positionsChanged) {
      database.settings.readingPositions = positions
    }

    touchDatabase()
    emitLibraryChange(true)
  }

  return { snapshot: getLibrarySnapshot(), removed: removed.size, failed }
}

/** 把名称转成文件名安全形式，保留中文。 */
function sanitizeFileName(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}

/** 重命名曲目：可改显示名与文件名，Song.id 保持不变，歌单 / 收藏 / 练习记录不受影响。 */
export async function renameSong(
  songId: string,
  input: { title?: string; fileName?: string }
): Promise<LibrarySnapshot> {
  const database = getDatabase()
  const song = database.songs.find((item) => item.id === songId)
  if (!song) throw new Error('曲目不存在')

  const nextTitle = typeof input.title === 'string' ? input.title.trim() : ''
  const nextFileName = typeof input.fileName === 'string' ? sanitizeFileName(input.fileName) : ''

  if (!nextTitle && !nextFileName) throw new Error('名称不能为空')

  if (nextFileName) {
    const ext = extname(song.filePath)
    const base = nextFileName.toLowerCase().endsWith(ext.toLowerCase())
      ? nextFileName.slice(0, -ext.length)
      : nextFileName
    if (!base) throw new Error('文件名不能为空')

    const target = join(dirname(song.filePath), `${base}${ext}`)
    if (!samePath(target, song.filePath)) {
      if (!isPathAllowed(target)) throw new Error('拒绝访问：目标不在已绑定的曲库目录内')
      const exists = await stat(target)
        .then(() => true)
        .catch(() => false)
      if (exists) throw new Error('同名文件已存在')

      await rename(song.filePath, target)
      song.filePath = target
      song.fileName = basename(target)
      song.updatedAt = Date.now()
    }
  }

  if (nextTitle) {
    song.title = nextTitle.slice(0, 200)
    song.userEdited = true
  }

  touchDatabase()
  emitLibraryChange(true)
  return getLibrarySnapshot()
}

/** 重命名曲库目录：同步更新目录路径、曲目路径与文件监听，Song.id 不变。 */
export async function renameLibraryRoot(rootId: string, name: string): Promise<LibrarySnapshot> {
  const database = getDatabase()
  const root = database.roots.find((item) => item.id === rootId)
  if (!root) throw new Error('目录不存在')
  if (root.isSample) throw new Error('内置示例曲库不能重命名')

  const safe = sanitizeFileName(name)
  if (!safe) throw new Error('目录名不能为空')

  const target = join(dirname(root.path), safe)
  if (samePath(target, root.path)) return getLibrarySnapshot()

  const conflict = database.roots.some(
    (item) => item.id !== rootId && (isUnderRoot(target, item.path) || isUnderRoot(item.path, target))
  )
  if (conflict) throw new Error('新名称与其它已绑定目录冲突')

  const exists = await stat(target)
    .then(() => true)
    .catch(() => false)
  if (exists) throw new Error('同名目录已存在')

  const oldPath = root.path
  const oldKey = normalizeForCompare(oldPath)
  const watcher = watchers.get(oldKey)
  if (watcher) {
    await watcher.close()
    watchers.delete(oldKey)
  }

  try {
    await rename(oldPath, target)
  } catch (error) {
    startWatcher(oldPath)
    throw error
  }

  root.path = target
  allowedRoots.delete(oldKey)
  allowRoot(target)
  startWatcher(target)

  for (const song of database.songs) {
    if (isUnderRoot(song.filePath, oldPath)) {
      song.filePath = `${target}${song.filePath.slice(oldPath.length)}`
      song.fileName = basename(song.filePath)
    }
  }

  touchDatabase()
  emitLibraryChange(true)
  return getLibrarySnapshot()
}

export function updateSong(songId: string, patch: SongPatch): Song {  const song = getDatabase().songs.find((item) => item.id === songId)
  if (!song) throw new Error('曲目不存在')

  let metadataChanged = false

  if (typeof patch.title === 'string') {
    song.title = patch.title.trim().slice(0, 200) || '未命名曲目'
    metadataChanged = true
  }
  if (typeof patch.artist === 'string') {
    song.artist = patch.artist.trim().slice(0, 120) || '未知歌手'
    metadataChanged = true
  }
  if (typeof patch.key === 'string') {
    song.key = patch.key.trim().slice(0, 20)
    metadataChanged = true
  }
  if (typeof patch.capo === 'number' && Number.isFinite(patch.capo)) {
    song.capo = Math.min(12, Math.max(0, Math.round(patch.capo)))
    metadataChanged = true
  }
  if (patch.bpm === null) {
    song.bpm = null
    metadataChanged = true
  } else if (typeof patch.bpm === 'number' && Number.isFinite(patch.bpm)) {
    song.bpm = Math.min(400, Math.max(20, Math.round(patch.bpm)))
    metadataChanged = true
  }
  if (Array.isArray(patch.tags)) {
    const seen = new Set<string>()
    song.tags = patch.tags
      .filter((tag): tag is string => typeof tag === 'string')
      .map((tag) => tag.trim().slice(0, 24))
      .filter((tag) => {
        if (!tag || seen.has(tag)) return false
        seen.add(tag)
        return true
      })
      .slice(0, 12)
    metadataChanged = true
  }
  if (typeof patch.favorite === 'boolean') {
    song.favorite = patch.favorite
  }

  if (metadataChanged) song.userEdited = true

  touchDatabase()
  emitLibraryChange(true)
  return publicSong(song)
}

export function setFavorite(songId: string, favorite: boolean): Song {
  const song = getDatabase().songs.find((item) => item.id === songId)
  if (!song) throw new Error('曲目不存在')

  song.favorite = favorite
  touchDatabase()
  emitLibraryChange(true)
  return publicSong(song)
}

export function recordOpen(songId: string): Song {
  const song = getDatabase().songs.find((item) => item.id === songId)
  if (!song) throw new Error('曲目不存在')

  song.lastOpenedAt = Date.now()
  song.practiceCount += 1
  touchDatabase()
  emitLibraryChange()
  return publicSong(song)
}

export function migrateFavorites(songIds: string[]): void {
  const database = getDatabase()
  const valid = new Set(songIds.filter((songId): songId is string => typeof songId === 'string'))

  database.pendingFavorites = [...valid]

  if (valid.size > 0) {
    for (const song of database.songs) {
      if (valid.has(song.id)) song.favorite = true
    }
  }

  database.favoritesMigrated = true
  touchDatabase()
  emitLibraryChange(true)
}

export async function readTextFile(filePath: string): Promise<string> {
  if (!isPathAllowed(filePath)) {
    throw new Error('拒绝访问：文件不在已绑定的曲库目录内')
  }
  if (!isTextSource(filePath)) {
    throw new Error('该文件不是 ChordPro 文本曲谱')
  }

  const fileStat = await stat(filePath)
  if (fileStat.size > MAX_TEXT_BYTES) {
    throw new Error('文件过大，暂不支持预览')
  }

  return (await readFile(filePath, 'utf8')).replace(/^\uFEFF/, '')
}

async function writeTextAtomic(filePath: string, text: string): Promise<void> {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tabflow.tmp`
  try {
    await writeFile(tempPath, text, 'utf8')
    await rename(tempPath, filePath)
  } catch (error) {
    await unlink(tempPath).catch(() => undefined)
    throw error
  }
}

function normalizeEditorText(content: string): string {
  if (typeof content !== 'string') throw new Error('内容格式无效')
  if (content.length > MAX_TEXT_BYTES) throw new Error('内容过大')
  return content.replace(/\r\n?/g, '\n')
}

/** 写回原文件：保留原文件的 BOM 与换行符。 */
export async function writeTextFile(filePath: string, content: string): Promise<{ savedAt: number }> {
  if (!isPathAllowed(filePath)) {
    throw new Error('拒绝访问：文件不在已绑定的曲库目录内')
  }
  if (!isTextSource(filePath)) {
    throw new Error('该文件不是 ChordPro 文本曲谱')
  }

  const original = await readFile(filePath)
  const hasBom = original.length >= 3 && original[0] === 0xef && original[1] === 0xbb && original[2] === 0xbf
  const hasCrlf = original.toString('utf8').includes('\r\n')

  const normalized = normalizeEditorText(content)
  const lineEndingText = hasCrlf ? normalized.replace(/\n/g, '\r\n') : normalized
  const finalText = hasBom ? `\uFEFF${lineEndingText}` : lineEndingText

  await writeTextAtomic(filePath, finalText)

  await enqueue(async () => {
    await upsertFromWatcher(filePath)
    lastScanAt = Date.now()
    touchDatabase()
    emitLibraryChange(true)
  })

  return { savedAt: Date.now() }
}

/**
 * 另存为：路径由系统保存框选择，不再要求位于已绑定目录内。
 * 新文件统一 CRLF、无 BOM；位于曲库根目录内时 watcher 会自动入库。
 */
export async function writeTextFileAs(
  targetPath: string,
  content: string
): Promise<{ savedAt: number; indexed: boolean }> {
  if (!isTextSource(targetPath)) {
    throw new Error('目标文件必须是 ChordPro 文本曲谱')
  }

  const normalized = normalizeEditorText(content)
  await writeTextAtomic(targetPath, normalized.replace(/\n/g, '\r\n'))

  const indexed = isPathAllowed(targetPath)
  if (indexed) {
    await enqueue(async () => {
      await upsertFromWatcher(targetPath)
      lastScanAt = Date.now()
      touchDatabase()
      emitLibraryChange(true)
    })
  }

  return { savedAt: Date.now(), indexed }
}

/**
 * 新建 ChordPro 曲谱：写入用户选定路径并立即入库。
 * 返回新建曲目的 id；目标不在已绑定目录内时 songId 为 null（未入库）。
 */
export async function createTextFile(
  targetPath: string,
  content: string
): Promise<{ filePath: string; songId: string | null; indexed: boolean }> {
  const { indexed } = await writeTextFileAs(targetPath, content)
  return {
    filePath: targetPath,
    songId: indexed ? buildSongId(targetPath) : null,
    indexed
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function readingPositionStore(): Record<string, ReadingPosition> {
  const raw = getDatabase().settings.readingPositions
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as Record<string, ReadingPosition>
}

export function getReadingPosition(songId: string): ReadingPosition | null {
  const value = readingPositionStore()[songId]
  if (!value || typeof value !== 'object') return null

  const page = Number(value.page)
  const ratio = Number(value.ratio)
  const scale = Number(value.scale)
  if (!Number.isFinite(page) || !Number.isFinite(ratio) || !Number.isFinite(scale)) return null

  return {
    page: Math.max(1, Math.round(page)),
    ratio: clamp(ratio, 0, 1),
    scale: clamp(scale, 0.5, 4),
    mode: value.mode === 'dual' ? 'dual' : 'single',
    updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : 0
  }
}

export function saveReadingPosition(
  songId: string,
  position: Omit<ReadingPosition, 'updatedAt'>
): void {
  if (!getDatabase().songs.some((song) => song.id === songId)) {
    throw new Error('曲目不存在')
  }

  const page = Number(position.page)
  const ratio = Number(position.ratio)
  const scale = Number(position.scale)
  if (!Number.isFinite(page) || !Number.isFinite(ratio) || !Number.isFinite(scale)) {
    throw new Error('阅读位置数据无效')
  }

  const store = { ...readingPositionStore() }
  store[songId] = {
    page: Math.max(1, Math.round(page)),
    ratio: clamp(ratio, 0, 1),
    scale: clamp(scale, 0.5, 4),
    mode: position.mode === 'dual' ? 'dual' : 'single',
    updatedAt: Date.now()
  }
  getDatabase().settings.readingPositions = store
  touchDatabase()
}

function validatePlaylistName(name: unknown): string {
  if (typeof name !== 'string') throw new Error('歌单名称无效')
  const trimmed = name.trim().slice(0, 60)
  if (!trimmed) throw new Error('歌单名称不能为空')
  return trimmed
}

function findPlaylist(playlistId: string): Playlist {
  const playlist = getDatabase().playlists.find((item) => item.id === playlistId)
  if (!playlist) throw new Error('歌单不存在')
  return playlist
}

export function createPlaylist(name: string): Playlist {
  const database = getDatabase()
  const trimmed = validatePlaylistName(name)
  if (database.playlists.some((playlist) => playlist.name.toLowerCase() === trimmed.toLowerCase())) {
    throw new Error('已存在同名歌单')
  }

  const now = Date.now()
  const playlist: Playlist = {
    id: uuidv4(),
    name: trimmed,
    songIds: [],
    createdAt: now,
    updatedAt: now
  }
  database.playlists.push(playlist)
  touchDatabase()
  emitLibraryChange(true)
  return { ...playlist, songIds: [...playlist.songIds] }
}

export function renamePlaylist(playlistId: string, name: string): Playlist {
  const database = getDatabase()
  const playlist = findPlaylist(playlistId)
  const trimmed = validatePlaylistName(name)
  if (
    database.playlists.some(
      (item) => item.id !== playlistId && item.name.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    throw new Error('已存在同名歌单')
  }

  playlist.name = trimmed
  playlist.updatedAt = Date.now()
  touchDatabase()
  emitLibraryChange(true)
  return { ...playlist, songIds: [...playlist.songIds] }
}

export function deletePlaylist(playlistId: string): void {
  const database = getDatabase()
  const index = database.playlists.findIndex((item) => item.id === playlistId)
  if (index < 0) throw new Error('歌单不存在')

  database.playlists.splice(index, 1)
  touchDatabase()
  emitLibraryChange(true)
}

export function addSongToPlaylist(playlistId: string, songId: string): Playlist {
  const database = getDatabase()
  const playlist = findPlaylist(playlistId)
  if (!database.songs.some((song) => song.id === songId)) throw new Error('曲目不存在')

  if (!playlist.songIds.includes(songId)) {
    playlist.songIds.push(songId)
    playlist.updatedAt = Date.now()
    touchDatabase()
    emitLibraryChange(true)
  }
  return { ...playlist, songIds: [...playlist.songIds] }
}

export function removeSongFromPlaylist(playlistId: string, songId: string): Playlist {
  const playlist = findPlaylist(playlistId)
  const index = playlist.songIds.indexOf(songId)
  if (index >= 0) {
    playlist.songIds.splice(index, 1)
    playlist.updatedAt = Date.now()
    touchDatabase()
    emitLibraryChange(true)
  }
  return { ...playlist, songIds: [...playlist.songIds] }
}

export function reorderPlaylist(playlistId: string, songIds: string[]): Playlist {
  const database = getDatabase()
  const playlist = findPlaylist(playlistId)
  const validIds = new Set(database.songs.map((song) => song.id))
  const next = songIds.filter((songId): songId is string => validIds.has(songId))

  // 去重后必须与歌单现有集合一致，避免渲染层传错数组把歌弄丢。
  if (next.length !== playlist.songIds.length || new Set(next).size !== playlist.songIds.length) {
    throw new Error('歌单排序数据不完整')
  }

  playlist.songIds = next
  playlist.updatedAt = Date.now()
  touchDatabase()
  emitLibraryChange(true)
  return { ...playlist, songIds: [...playlist.songIds] }
}

export async function disposeLibrary(): Promise<void> {
  for (const watcher of watchers.values()) {
    void watcher.close()
  }
  watchers.clear()
  await flushDatabase()
}

export function getLibraryDatabasePath(): string {
  return getDatabasePath()
}
