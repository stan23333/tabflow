import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { ChordProParser } from 'chordsheetjs'
import type { LibraryScanResult, Song, SongSourceType } from '../../src/types/song'

const CHORDPRO_EXTENSIONS = new Set(['.pro', '.cho', '.chordpro', '.chopro', '.crd'])
const PDF_EXTENSIONS = new Set(['.pdf'])
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'])
const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', 'out', 'release', 'dist', '.vite', '.idea', '.vscode'])
const MAX_SCAN_ENTRIES = 20000
const MAX_PARSE_BYTES = 2 * 1024 * 1024
const MAX_TEXT_BYTES = 4 * 1024 * 1024

type ParsedSheet = ReturnType<ChordProParser['parse']>

/** 已绑定曲库根目录，`local-file://` 协议只允许读取这些目录内的文件。 */
const allowedRoots = new Set<string>()
let initialScan: LibraryScanResult | null = null

function normalizeForCompare(target: string): string {
  const absolute = resolve(target)
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute
}

export function allowRoot(root: string): void {
  allowedRoots.add(normalizeForCompare(root))
}

export function isPathAllowed(target: string): boolean {
  const normalized = normalizeForCompare(target)
  for (const root of allowedRoots) {
    if (normalized === root) return true
    if (normalized.startsWith(root.endsWith(sep) ? root : root + sep)) return true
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

export function isTextSource(filePath: string): boolean {
  return CHORDPRO_EXTENSIONS.has(extname(filePath).toLowerCase())
}

function readMetadata(parsed: ParsedSheet, name: string): string {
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

async function parseChordProFile(filePath: string, fileName: string): Promise<Partial<Song>> {
  const fileStat = await stat(filePath)
  if (fileStat.size > MAX_PARSE_BYTES) return {}

  const raw = await readFile(filePath, 'utf8')
  // 去掉可能的 BOM，避免首行 {title:} 解析失败。
  const source = raw.replace(/^\uFEFF/, '')

  try {
    const parsed = new ChordProParser().parse(source)
    const title = readMetadata(parsed, 'title')
    const artist = readMetadata(parsed, 'artist')
    return {
      title: title || fileName.replace(/\.[^.]+$/, ''),
      artist: artist || '未知歌手',
      key: readMetadata(parsed, 'key'),
      capo: toPositiveInt(readMetadata(parsed, 'capo'), 0) ?? 0,
      bpm: toPositiveInt(readMetadata(parsed, 'tempo'), null),
      tags: splitTags([readMetadata(parsed, 'tags'), readMetadata(parsed, 'tag')].filter(Boolean).join(','))
    }
  } catch {
    // 单个文件解析失败不应中断整次扫描。
    return {
      title: fileName.replace(/\.[^.]+$/, ''),
      artist: '未知歌手'
    }
  }
}

function buildSongId(filePath: string): string {
  return createHash('sha1').update(normalizeForCompare(filePath)).digest('hex').slice(0, 16)
}

async function buildSong(filePath: string, fileName: string, sourceType: SongSourceType, isSample: boolean): Promise<Song> {
  const fileStat = await stat(filePath)
  const meta = sourceType === 'chordpro' ? await parseChordProFile(filePath, fileName) : {}

  return {
    id: buildSongId(filePath),
    filePath,
    fileName,
    sourceType,
    title: meta.title ?? fileName.replace(/\.[^.]+$/, ''),
    artist: meta.artist ?? '未知歌手',
    key: meta.key ?? '',
    capo: meta.capo ?? 0,
    bpm: meta.bpm ?? null,
    tags: meta.tags ?? [],
    favorite: false,
    fileSize: fileStat.size,
    updatedAt: fileStat.mtimeMs,
    isSample
  }
}

export async function scanFolder(root: string, options?: { isSample?: boolean }): Promise<LibraryScanResult> {
  const isSample = options?.isSample ?? false
  allowRoot(root)

  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  const songs: Song[] = []
  let skippedCount = 0

  for (const entry of entries.slice(0, MAX_SCAN_ENTRIES)) {
    if (entry.isDirectory()) continue

    const fileName = entry.name
    if (fileName.startsWith('.')) continue

    const parentPath = entry.parentPath || root
    const segments = parentPath.split(/[\\/]/)
    if (segments.some((segment) => IGNORED_DIRECTORIES.has(segment))) {
      skippedCount += 1
      continue
    }

    const sourceType = detectSourceType(fileName)
    if (!sourceType) continue

    const filePath = join(parentPath, fileName)
    try {
      songs.push(await buildSong(filePath, fileName, sourceType, isSample))
    } catch {
      skippedCount += 1
    }
  }

  songs.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'))

  return {
    folder: root,
    songs,
    scannedAt: Date.now(),
    skippedCount,
    isSample
  }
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

export function setInitialScan(result: LibraryScanResult | null): void {
  initialScan = result
}

export function getInitialScan(): LibraryScanResult | null {
  return initialScan
}
