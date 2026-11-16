import { create } from 'zustand'
import type { ActivePractice, PracticeStats } from '@/types/practice'

let bootstrapStarted = false
let subscribed = false

interface PracticeState {
  active: ActivePractice | null
  stats: PracticeStats | null
  now: number
  loading: boolean
  error: string | null
  bootstrap: () => Promise<void>
  start: (songId: string) => Promise<void>
  stop: () => Promise<void>
  refresh: () => Promise<void>
  tick: () => void
  clearError: () => void
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : '练习记录操作失败'
}

export const usePracticeStore = create<PracticeState>()((set, get) => ({
  active: null,
  stats: null,
  now: Date.now(),
  loading: true,
  error: null,

  bootstrap: async () => {
    if (bootstrapStarted) return
    bootstrapStarted = true

    if (!subscribed) {
      subscribed = true
      window.api.practice.onChanged((stats) => {
        set({ stats, active: stats.active })
      })
    }

    try {
      const [active, stats] = await Promise.all([
        window.api.practice.active(),
        window.api.practice.stats()
      ])
      set({ active: active ?? stats.active, stats, now: Date.now() })
    } catch (error) {
      set({ error: toMessage(error) })
    } finally {
      set({ loading: false })
    }
  },

  start: async (songId) => {
    try {
      const active = await window.api.practice.start(songId)
      set({ active, now: Date.now(), error: null })
    } catch (error) {
      set({ error: toMessage(error) })
    }
  },

  stop: async () => {
    try {
      const stats = await window.api.practice.stop()
      set({ active: null, stats, now: Date.now() })
    } catch (error) {
      set({ error: toMessage(error) })
    }
  },

  refresh: async () => {
    try {
      const stats = await window.api.practice.stats()
      set({ stats, active: stats.active })
    } catch (error) {
      set({ error: toMessage(error) })
    }
  },

  tick: () => {
    if (!get().active) return
    set({ now: Date.now() })
  },

  clearError: () => set({ error: null })
}))
