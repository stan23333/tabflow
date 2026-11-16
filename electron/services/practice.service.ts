import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import { DatabaseSync } from 'node:sqlite'
import { v4 as uuidv4 } from 'uuid'
import type {
  ActivePractice,
  PracticeDayDetail,
  PracticeDayRecord,
  PracticeStats
} from '../../src/types/practice'
import { getDatabase } from './database.service'

const HEARTBEAT_MS = 30_000

interface ActiveSessionInternal {
  songId: string
  songTitle: string
  startedAt: number
  lastFlushAt: number
}

interface SegmentRow {
  id: string
  song_id: string
  song_title: string
  started_at: number
  ended_at: number
  duration_sec: number
}

let database: DatabaseSync | null = null
let active: ActiveSessionInternal | null = null
let heartbeatTimer: NodeJS.Timeout | null = null
const listeners = new Set<(stats: PracticeStats) => void>()

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function dayKey(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function startOfWeek(timestamp: number): number {
  const date = new Date(startOfDay(timestamp))
  const weekday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - weekday)
  return date.getTime()
}

function startOfMonth(timestamp: number): number {
  const date = new Date(timestamp)
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime()
}

function addDays(timestamp: number, days: number): number {
  const date = new Date(timestamp)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

function requireDatabase(): DatabaseSync {
  if (!database) throw new Error('练习数据库不可用')
  return database
}

function publicActive(): ActivePractice | null {
  if (!active) return null
  return {
    songId: active.songId,
    songTitle: active.songTitle,
    startedAt: active.startedAt
  }
}

function splitInterval(startMs: number, endMs: number): Array<{ day: string; startedAt: number; endedAt: number; seconds: number }> {
  const result: Array<{ day: string; startedAt: number; endedAt: number; seconds: number }> = []
  let cursor = startMs

  while (cursor < endMs) {
    const date = new Date(cursor)
    const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime()
    const segmentEnd = Math.min(endMs, nextMidnight)
    const seconds = Math.round((segmentEnd - cursor) / 1000)

    if (seconds >= 1) {
      result.push({
        day: dayKey(cursor),
        startedAt: cursor,
        endedAt: segmentEnd,
        seconds
      })
    }
    cursor = segmentEnd
  }

  return result
}

function flushActive(now = Date.now()): void {
  if (!active) return
  const segments = splitInterval(active.lastFlushAt, now)
  if (segments.length > 0) {
    const db = requireDatabase()
    const insert = db.prepare(
      `INSERT INTO practice_segment
        (id, song_id, song_title, day, started_at, ended_at, duration_sec)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    for (const segment of segments) {
      insert.run(
        uuidv4(),
        active.songId,
        active.songTitle,
        segment.day,
        segment.startedAt,
        segment.endedAt,
        segment.seconds
      )
    }
  }
  active.lastFlushAt = now
}

function ensureHeartbeat(): void {
  if (heartbeatTimer) return
  heartbeatTimer = setInterval(() => {
    if (!active) return
    try {
      flushActive()
      emitPracticeChanged()
    } catch (error) {
      console.error('[tabflow] 练习心跳写入失败', error)
    }
  }, HEARTBEAT_MS)
}

function clearHeartbeat(): void {
  if (!heartbeatTimer) return
  clearInterval(heartbeatTimer)
  heartbeatTimer = null
}

export function emitPracticeChanged(): void {
  const stats = getPracticeStats()
  for (const listener of listeners) {
    try {
      listener(stats)
    } catch (error) {
      console.error('[tabflow] 练习订阅回调失败', error)
    }
  }
}

export function subscribePractice(listener: (stats: PracticeStats) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getActivePractice(): ActivePractice | null {
  return publicActive()
}

export function getPracticeStats(): PracticeStats {
  const now = Date.now()
  const db = database
  const days: Record<string, number> = {}
  let totalSeconds = 0

  if (db) {
    const rows = db
      .prepare('SELECT day, SUM(duration_sec) AS seconds FROM practice_segment GROUP BY day')
      .all() as unknown as Array<{ day: string; seconds: number }>

    for (const row of rows) {
      const seconds = Number(row.seconds) || 0
      days[row.day] = seconds
      totalSeconds += seconds
    }
  }

  const todayStart = startOfDay(now)
  const today = dayKey(now)
  const weekStart = startOfWeek(now)
  const monthStart = startOfMonth(now)

  let weekSeconds = 0
  let monthSeconds = 0
  for (const [day, seconds] of Object.entries(days)) {
    const timestamp = new Date(`${day}T00:00:00`).getTime()
    if (timestamp >= weekStart) weekSeconds += seconds
    if (timestamp >= monthStart) monthSeconds += seconds
  }

  let cursor = todayStart
  if (!days[dayKey(cursor)]) cursor = addDays(cursor, -1)
  let streakDays = 0
  while (days[dayKey(cursor)] > 0) {
    streakDays += 1
    cursor = addDays(cursor, -1)
  }

  return {
    days,
    totalSeconds,
    todaySeconds: days[today] ?? 0,
    weekSeconds,
    monthSeconds,
    streakDays,
    active: publicActive()
  }
}

export async function initPracticeService(): Promise<void> {
  try {
    const dataDirectory = join(app.getPath('userData'), 'data')
    await mkdir(dataDirectory, { recursive: true })
    database = new DatabaseSync(join(dataDirectory, 'practice.db'))
    database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS practice_segment (
        id TEXT PRIMARY KEY,
        song_id TEXT NOT NULL,
        song_title TEXT NOT NULL,
        day TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER NOT NULL,
        duration_sec INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_practice_day ON practice_segment(day);
    `)
  } catch (error) {
    console.error('[tabflow] 练习数据库初始化失败', error)
    database = null
  }
}

export function startPractice(songId: string): ActivePractice {
  const song = getDatabase().songs.find((item) => item.id === songId)
  if (!song) throw new Error('曲目不存在')

  const now = Date.now()
  if (active) {
    try {
      flushActive(now)
    } catch (error) {
      console.error('[tabflow] 切换练习时写入失败', error)
    }
  }

  active = {
    songId,
    songTitle: song.title,
    startedAt: now,
    lastFlushAt: now
  }
  ensureHeartbeat()
  emitPracticeChanged()
  return publicActive() as ActivePractice
}

export function stopPractice(): PracticeStats {
  const now = Date.now()
  if (active) {
    try {
      flushActive(now)
    } catch (error) {
      console.error('[tabflow] 结束练习时写入失败', error)
    }
  }
  active = null
  clearHeartbeat()
  const stats = getPracticeStats()
  emitPracticeChanged()
  return stats
}

export function getPracticeDay(date: string): PracticeDayDetail {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期格式无效')
  const db = requireDatabase()
  const rows = db
    .prepare(
      `SELECT id, song_id, song_title, started_at, ended_at, duration_sec
       FROM practice_segment WHERE day = ? ORDER BY started_at ASC`
    )
    .all(date) as unknown as SegmentRow[]

  const sessions: PracticeDayRecord[] = rows.map((row) => ({
    id: row.id,
    songId: row.song_id,
    songTitle: row.song_title,
    startedAt: Number(row.started_at),
    endedAt: Number(row.ended_at),
    durationSec: Number(row.duration_sec)
  }))

  return {
    date,
    totalSeconds: sessions.reduce((sum, session) => sum + session.durationSec, 0),
    sessions
  }
}

export async function disposePracticeService(): Promise<void> {
  clearHeartbeat()
  try {
    if (active) flushActive()
  } catch (error) {
    console.error('[tabflow] 退出时写入练习记录失败', error)
  }
  active = null
  if (database) {
    try {
      database.close()
    } catch {
      // 忽略关闭失败。
    }
    database = null
  }
}
