import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import type { LibraryRoot, Playlist, Song } from '../../src/types/song'

export interface StoredSong extends Song {
  /** 前 128KB 的 SHA-1，用于改名重联；读不到时为 null。 */
  contentHash: string | null
  /** 文件消失的时间；超过 30 天的孤儿会在启动时清理。 */
  missingAt: number | null
  /** 用户手动改过元数据，重新扫描时不再覆盖。 */
  userEdited: boolean
}

export interface DatabaseState {
  schemaVersion: number
  roots: LibraryRoot[]
  songs: StoredSong[]
  playlists: Playlist[]
  settings: Record<string, unknown>
  favoritesMigrated: boolean
  /** 从旧版 localStorage 迁移过来、尚未在扫描中命中的收藏 id。 */
  pendingFavorites: string[]
}

const SCHEMA_VERSION = 1
const SAVE_DEBOUNCE_MS = 300

function createEmptyState(): DatabaseState {
  return {
    schemaVersion: SCHEMA_VERSION,
    roots: [],
    songs: [],
    playlists: [],
    settings: {},
    favoritesMigrated: false,
    pendingFavorites: []
  }
}

let state: DatabaseState = createEmptyState()
let databasePath = ''
let backupPath = ''
let dirty = false
let saveTimer: NodeJS.Timeout | null = null
let writeChain: Promise<void> = Promise.resolve()

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function sanitizeSong(raw: unknown): StoredSong | null {
  const record = asRecord(raw)
  if (!record) return null

  const id = asString(record.id)
  const filePath = asString(record.filePath)
  const sourceType = record.sourceType
  if (!id || !filePath) return null
  if (sourceType !== 'chordpro' && sourceType !== 'pdf' && sourceType !== 'image') return null

  return {
    id,
    filePath,
    fileName: asString(record.fileName, filePath.split(/[\\/]/).pop() ?? filePath),
    sourceType,
    title: asString(record.title, '未命名曲目'),
    artist: asString(record.artist, '未知歌手'),
    key: asString(record.key),
    capo: Math.max(0, Math.round(asNumber(record.capo))),
    bpm: typeof record.bpm === 'number' && Number.isFinite(record.bpm) ? record.bpm : null,
    tags: Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    favorite: record.favorite === true,
    fileSize: Math.max(0, asNumber(record.fileSize)),
    updatedAt: asNumber(record.updatedAt),
    addedAt: asNumber(record.addedAt, asNumber(record.updatedAt)),
    isSample: record.isSample === true,
    lastOpenedAt: typeof record.lastOpenedAt === 'number' ? record.lastOpenedAt : null,
    practiceCount: Math.max(0, Math.round(asNumber(record.practiceCount))),
    missing: record.missing === true,
    contentHash: typeof record.contentHash === 'string' ? record.contentHash : null,
    missingAt: typeof record.missingAt === 'number' ? record.missingAt : null,
    userEdited: record.userEdited === true
  }
}

function sanitizeRoot(raw: unknown): LibraryRoot | null {
  const record = asRecord(raw)
  if (!record) return null
  const path = asString(record.path)
  if (!path) return null
  return {
    id: asString(record.id, path),
    path,
    isSample: record.isSample === true,
    addedAt: asNumber(record.addedAt, Date.now()),
    lastScanAt: asNumber(record.lastScanAt)
  }
}

function sanitizePlaylist(raw: unknown): Playlist | null {
  const record = asRecord(raw)
  if (!record) return null
  const id = asString(record.id)
  const name = asString(record.name).trim()
  if (!id || !name) return null
  return {
    id,
    name,
    songIds: Array.isArray(record.songIds)
      ? record.songIds.filter((songId): songId is string => typeof songId === 'string')
      : [],
    createdAt: asNumber(record.createdAt, Date.now()),
    updatedAt: asNumber(record.updatedAt, Date.now())
  }
}

function migrateState(raw: unknown): DatabaseState {
  const record = asRecord(raw)
  if (!record) return createEmptyState()

  return {
    schemaVersion: SCHEMA_VERSION,
    roots: Array.isArray(record.roots)
      ? record.roots.map(sanitizeRoot).filter((root): root is LibraryRoot => root !== null)
      : [],
    songs: Array.isArray(record.songs)
      ? record.songs.map(sanitizeSong).filter((song): song is StoredSong => song !== null)
      : [],
    playlists: Array.isArray(record.playlists)
      ? record.playlists.map(sanitizePlaylist).filter((playlist): playlist is Playlist => playlist !== null)
      : [],
    settings: asRecord(record.settings) ?? {},
    favoritesMigrated: record.favoritesMigrated === true,
    pendingFavorites: Array.isArray(record.pendingFavorites)
      ? record.pendingFavorites.filter((songId): songId is string => typeof songId === 'string')
      : []
  }
}

async function readStateFile(filePath: string): Promise<DatabaseState | null> {
  try {
    const raw = await readFile(filePath, 'utf8')
    return migrateState(JSON.parse(raw))
  } catch {
    return null
  }
}

export async function initDatabase(): Promise<void> {
  databasePath = join(app.getPath('userData'), 'data', 'library.json')
  backupPath = `${databasePath}.bak`
  await mkdir(dirname(databasePath), { recursive: true })

  const primary = await readStateFile(databasePath)
  state = primary ?? (await readStateFile(backupPath)) ?? createEmptyState()

  if (!primary && existsSync(databasePath)) {
    console.warn('[tabflow] library.json 读取失败，已回退到备份或空库')
  }

  dirty = false
}

export function getDatabase(): DatabaseState {
  return state
}

export function getDatabasePath(): string {
  return databasePath
}

/** 标记有变更，并在 300ms 后落盘（防抖）。 */
export function touchDatabase(): void {
  dirty = true
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void flushDatabase()
  }, SAVE_DEBOUNCE_MS)
}

async function writeSnapshot(text: string): Promise<void> {
  const temporaryPath = `${databasePath}.tmp`
  await writeFile(temporaryPath, text, 'utf8')
  if (existsSync(databasePath)) {
    await copyFile(databasePath, backupPath)
  }
  await rename(temporaryPath, databasePath)
}

/** 立即落盘；退出前必须调用。写入串行化，避免半截 JSON。 */
export async function flushDatabase(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  if (!dirty) return

  dirty = false
  const text = `${JSON.stringify(state, null, 2)}\n`

  writeChain = writeChain
    .then(() => writeSnapshot(text))
    .catch((error: unknown) => {
      dirty = true
      console.error('[tabflow] 索引库写入失败', error)
    })

  await writeChain
}
