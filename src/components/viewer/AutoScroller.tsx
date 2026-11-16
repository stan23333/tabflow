import { useCallback, useEffect, useRef, useState } from 'react'
import type { JSX, RefObject } from 'react'
import { Gauge, Pause, Play } from 'lucide-react'
import { cn } from '@/lib/cn'

const SPEED_KEY = 'tabflow.viewer.speed'
const MIN_SPEED = 1
const MAX_SPEED = 10
const BASE_PIXELS_PER_SECOND = 22
const WHEEL_RESUME_DELAY_MS = 1600

function readSpeed(): number {
  try {
    const value = Number(window.localStorage.getItem(SPEED_KEY))
    if (Number.isFinite(value) && value >= MIN_SPEED && value <= MAX_SPEED) return Math.round(value)
  } catch {
    // 忽略 localStorage 不可用。
  }
  return 4
}

export function AutoScroller({
  scrollRef,
  disabled = false
}: {
  scrollRef: RefObject<HTMLDivElement | null>
  disabled?: boolean
}): JSX.Element {
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(readSpeed)
  const [wheelHold, setWheelHold] = useState(false)
  const playingRef = useRef(playing)
  const resumeTimerRef = useRef<number | null>(null)

  playingRef.current = playing

  const clearResumeTimer = useCallback((): void => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = null
    }
  }, [])

  const toggle = useCallback((): void => {
    clearResumeTimer()
    setWheelHold(false)
    setPlaying((current) => !current)
  }, [clearResumeTimer])

  useEffect(() => {
    if (!playing || disabled) return

    let frame = 0
    let last = performance.now()

    const tick = (now: number): void => {
      const container = scrollRef.current
      if (!container) return

      const delta = Math.min(64, now - last)
      last = now
      container.scrollTop += (speed * BASE_PIXELS_PER_SECOND * delta) / 1000

      if (container.scrollTop + container.clientHeight >= container.scrollHeight - 2) {
        setPlaying(false)
        return
      }
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [playing, speed, disabled, scrollRef])

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return

    const handleWheel = (): void => {
      if (!playingRef.current) return
      setPlaying(false)
      setWheelHold(true)
      clearResumeTimer()
      resumeTimerRef.current = window.setTimeout(() => {
        resumeTimerRef.current = null
        setWheelHold(false)
        setPlaying(true)
      }, WHEEL_RESUME_DELAY_MS)
    }

    container.addEventListener('wheel', handleWheel, { passive: true })
    return () => {
      container.removeEventListener('wheel', handleWheel)
      clearResumeTimer()
    }
  }, [scrollRef, clearResumeTimer])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.code !== 'Space' || disabled) return

      const target = event.target as HTMLElement | null
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLButtonElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable === true
      ) {
        return
      }
      if (document.querySelector('.fixed.inset-0')) return

      event.preventDefault()
      toggle()
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [disabled, toggle])

  useEffect(() => {
    if (disabled) {
      setPlaying(false)
      setWheelHold(false)
      clearResumeTimer()
    }
  }, [disabled, clearResumeTimer])

  const updateSpeed = (value: number): void => {
    setSpeed(value)
    try {
      window.localStorage.setItem(SPEED_KEY, String(value))
    } catch {
      // 忽略。
    }
  }

  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-line bg-panel/95 px-3 py-1.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.9)] backdrop-blur">
        <button
          type="button"
          onClick={toggle}
          disabled={disabled}
          aria-label={playing ? '暂停自动滚屏' : '开始自动滚屏'}
          className={cn(
            'grid h-7 w-7 place-items-center rounded-lg border transition-colors',
            playing
              ? 'border-accent/40 bg-accent/15 text-accent'
              : 'border-line bg-panel-2 text-fg-dim hover:border-line-strong hover:text-fg',
            disabled && 'cursor-not-allowed opacity-40'
          )}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>

        <span className="flex items-center gap-1 text-[10px] text-fg-mute">
          <Gauge size={11} />
          滚屏
        </span>

        <input
          type="range"
          min={MIN_SPEED}
          max={MAX_SPEED}
          step={1}
          value={speed}
          onChange={(event) => updateSpeed(Number(event.target.value))}
          aria-label="自动滚屏速度"
          className="h-1 w-24 accent-accent"
        />

        <span className="w-5 text-center text-[10px] tabular-nums text-fg-dim">{speed}</span>

        <span className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[9px] text-fg-mute">
          Space
        </span>

        {wheelHold && <span className="text-[9px] text-accent/80">滚轮接管…</span>}
      </div>
    </div>
  )
}
