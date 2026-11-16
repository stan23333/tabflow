export interface ActivePractice {
  songId: string
  songTitle: string
  startedAt: number
}

export interface PracticeDayRecord {
  id: string
  songId: string
  songTitle: string
  startedAt: number
  endedAt: number
  durationSec: number
}

export interface PracticeDayDetail {
  date: string
  totalSeconds: number
  sessions: PracticeDayRecord[]
}

export interface PracticeStats {
  /** 本地日期 YYYY-MM-DD → 秒数 */
  days: Record<string, number>
  totalSeconds: number
  todaySeconds: number
  weekSeconds: number
  monthSeconds: number
  streakDays: number
  active: ActivePractice | null
}
