import { useEffect, useMemo, useState } from 'react'
import type { JSX } from 'react'
import { CalendarDays, Flame, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import {
  addDays,
  addMonths,
  formatDuration,
  localDayKey,
  startOfWeekMonday
} from '@/lib/practice-format'
import { usePracticeStore } from '@/store/usePracticeStore'
import type { PracticeDayDetail } from '@/types/practice'

type HeatView = 'day' | 'week' | 'month' | 'year'

const VIEWS: Array<{ key: HeatView; label: string }> = [
  { key: 'day', label: '日' },
  { key: 'week', label: '周' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' }
]

const LEVEL_CLASS = [
  'border border-line bg-panel-3/40',
  'bg-[#3a2b1b]',
  'bg-[#6b4a25]',
  'bg-[#a8763b]',
  'bg-accent'
]

function levelFor(seconds: number): number {
  if (seconds <= 0) return 0
  if (seconds < 15 * 60) return 1
  if (seconds < 45 * 60) return 2
  if (seconds < 90 * 60) return 3
  return 4
}

function clockTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

function DayDetailModal({ date, onClose }: { date: string; onClose: () => void }): JSX.Element {
  const [detail, setDetail] = useState<PracticeDayDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setDetail(null)
    setError(null)
    void window.api.practice
      .day(date)
      .then((value) => {
        if (!cancelled) setDetail(value)
      })
      .catch((value: unknown) => {
        if (!cancelled) setError(value instanceof Error ? value.message : '读取练习记录失败')
      })
    return () => {
      cancelled = true
    }
  }, [date])

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭练习记录"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/55"
      />
      <div className="relative flex w-[380px] max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.14em] text-fg-mute">练习记录</p>
            <h2 className="mt-0.5 text-[14px] font-semibold text-fg">{date}</h2>
          </div>
          {detail && (
            <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-accent">
              {formatDuration(detail.totalSeconds)}
            </span>
          )}
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="rounded p-1 text-fg-mute hover:bg-panel-2 hover:text-fg"
          >
            <X size={14} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {!detail && !error && (
            <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-fg-mute">
              <Loader2 size={13} className="animate-spin" />
              读取中…
            </div>
          )}
          {error && <p className="px-2 py-6 text-[11px] text-danger">{error}</p>}
          {detail && detail.sessions.length === 0 && (
            <p className="px-2 py-8 text-center text-[11px] text-fg-mute">这一天还没有练习记录。</p>
          )}
          {detail?.sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-panel-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] text-fg">{session.songTitle}</p>
                <p className="text-[9.5px] text-fg-mute">
                  {clockTime(session.startedAt)} – {clockTime(session.endedAt)}
                </p>
              </div>
              <span className="shrink-0 text-[10.5px] tabular-nums text-accent">
                {formatDuration(session.durationSec)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PracticeHeatmap(): JSX.Element {
  const stats = usePracticeStore((state) => state.stats)
  const active = usePracticeStore((state) => state.active)
  const [view, setView] = useState<HeatView>('day')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const days = stats?.days ?? {}
  const now = Date.now()
  const todayKey = localDayKey(now)

  const dayCells = useMemo(() => {
    const start = addDays(startOfWeekMonday(now), -28)
    return Array.from({ length: 35 }, (_, index) => {
      const timestamp = addDays(start, index)
      const key = localDayKey(timestamp)
      return {
        key,
        timestamp,
        seconds: days[key] ?? 0,
        future: timestamp > now,
        today: key === todayKey
      }
    })
  }, [days, now, todayKey])

  const weekCells = useMemo(() => {
    const current = startOfWeekMonday(now)
    return Array.from({ length: 12 }, (_, index) => {
      const start = addDays(current, -7 * (11 - index))
      let seconds = 0
      for (let offset = 0; offset < 7; offset += 1) {
        seconds += days[localDayKey(addDays(start, offset))] ?? 0
      }
      return { start, seconds }
    })
  }, [days, now])

  const monthCells = useMemo(() => {
    const current = new Date(now)
    return Array.from({ length: 12 }, (_, index) => {
      const date = addMonths(current.getTime(), index - 11)
      const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      let seconds = 0
      for (const [key, value] of Object.entries(days)) {
        if (key.startsWith(prefix)) seconds += value
      }
      return { date, prefix, seconds }
    })
  }, [days, now])

  const yearCells = useMemo(() => {
    const current = new Date(now).getFullYear()
    return Array.from({ length: 5 }, (_, index) => {
      const year = current - 4 + index
      let seconds = 0
      for (const [key, value] of Object.entries(days)) {
        if (key.startsWith(`${year}-`)) seconds += value
      }
      return { year, seconds }
    })
  }, [days, now])

  const totalDays = Object.values(days).filter((seconds) => seconds > 0).length

  return (
    <div className="mt-5 rounded-xl border border-line bg-panel-2/40 p-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-fg-mute">
          <CalendarDays size={11} />
          练习
        </span>
        <div className="flex rounded-md border border-line bg-panel p-0.5">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setView(item.key)}
              className={cn(
                'rounded px-1.5 py-[1px] text-[9.5px] transition-colors',
                view === item.key ? 'bg-panel-3 text-fg' : 'text-fg-mute hover:text-fg-dim'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2">
        {view === 'day' && (
          <div className="grid grid-cols-7 gap-[3px]">
            {dayCells.map((cell) => (
              <button
                key={cell.key}
                type="button"
                disabled={cell.future}
                title={`${cell.key} · ${formatDuration(cell.seconds)}`}
                aria-label={`${cell.key} 练习 ${formatDuration(cell.seconds)}`}
                onClick={() => setSelectedDay(cell.key)}
                className={cn(
                  'h-4 w-full rounded-[3px] transition-transform hover:scale-110',
                  LEVEL_CLASS[levelFor(cell.seconds)],
                  cell.today && 'ring-1 ring-accent/70',
                  cell.future && 'opacity-25'
                )}
              />
            ))}
          </div>
        )}

        {view === 'week' && (
          <div className="grid grid-cols-6 gap-1">
            {weekCells.map((cell) => (
              <div
                key={localDayKey(cell.start)}
                title={`${localDayKey(cell.start)} 起 · ${formatDuration(cell.seconds)}`}
                className={cn('h-4 rounded-[3px]', LEVEL_CLASS[levelFor(cell.seconds)])}
              />
            ))}
          </div>
        )}

        {view === 'month' && (
          <div className="grid grid-cols-6 gap-1">
            {monthCells.map((cell) => (
              <div
                key={cell.prefix}
                title={`${cell.date.getFullYear()}年${cell.date.getMonth() + 1}月 · ${formatDuration(cell.seconds)}`}
                className={cn('h-4 rounded-[3px]', LEVEL_CLASS[levelFor(cell.seconds)])}
              />
            ))}
          </div>
        )}

        {view === 'year' && (
          <div className="grid grid-cols-5 gap-1">
            {yearCells.map((cell) => (
              <div
                key={cell.year}
                title={`${cell.year}年 · ${formatDuration(cell.seconds)}`}
                className={cn('h-4 rounded-[3px]', LEVEL_CLASS[levelFor(cell.seconds)])}
              />
            ))}
          </div>
        )}
      </div>

      <p className="mt-2 truncate text-[9.5px] text-fg-mute">
        今日 {formatDuration(stats?.todaySeconds ?? 0)} · 本周 {formatDuration(stats?.weekSeconds ?? 0)}
      </p>
      <p className="mt-0.5 flex items-center gap-1 truncate text-[9.5px] text-fg-mute">
        {stats && stats.streakDays > 0 ? (
          <Flame size={9} className="text-accent" />
        ) : (
          <span className="h-[9px] w-[9px]" />
        )}
        {stats?.streakDays ? `连续 ${stats.streakDays} 天 · ` : ''}
        累计 {formatDuration(stats?.totalSeconds ?? 0)}
        {totalDays > 0 ? ` · ${totalDays} 天` : ''}
      </p>

      {active && (
        <p className="mt-1.5 truncate rounded border border-accent/20 bg-accent-soft/40 px-1.5 py-0.5 text-[9.5px] text-accent">
          练习中 · {active.songTitle}
        </p>
      )}

      {selectedDay && <DayDetailModal date={selectedDay} onClose={() => setSelectedDay(null)} />}
    </div>
  )
}
