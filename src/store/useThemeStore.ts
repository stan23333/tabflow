import { create } from 'zustand'
import {
  applyResolvedTheme,
  readThemePreference,
  resolveTheme,
  THEME_MEDIA_QUERY,
  writeThemePreference
} from '@/lib/theme'
import type { ResolvedTheme, ThemePreference } from '@/types/theme'

interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  ready: boolean
  init: () => Promise<void>
  setPreference: (preference: ThemePreference) => Promise<void>
}

let started = false
let mediaBound = false
let pushBound = false

export const useThemeStore = create<ThemeState>()((set, get) => ({
  preference: 'system',
  resolved: 'dark',
  ready: false,

  init: async () => {
    if (started) return
    started = true

    const preference = readThemePreference()
    const resolved = resolveTheme(preference)
    applyResolvedTheme(resolved)
    set({ preference, resolved })

    if (!pushBound) {
      pushBound = true
      // 主进程在系统外观变化时主动推送，比 matchMedia 事件更可靠（Windows / macOS 一致）。
      window.api.system.onThemeChanged((state) => {
        applyResolvedTheme(state.resolved)
        set({ preference: state.preference, resolved: state.resolved })
      })
    }

    // 交给主进程：nativeTheme.themeSource 同步 Windows 标题栏与系统外观。
    try {
      await window.api.system.setTheme(preference)
      const next = resolveTheme(preference)
      applyResolvedTheme(next)
      set({ resolved: next, ready: true })
    } catch {
      set({ ready: true })
    }

    if (!mediaBound) {
      mediaBound = true
      window.matchMedia(THEME_MEDIA_QUERY).addEventListener('change', (event) => {
        if (get().preference !== 'system') return
        // 用事件自带的 matches：事件回调里立刻重新查询可能仍是旧值。
        const next: ResolvedTheme = event.matches ? 'dark' : 'light'
        applyResolvedTheme(next)
        set({ resolved: next })
      })
    }
  },

  setPreference: async (preference) => {
    writeThemePreference(preference)
    applyResolvedTheme(resolveTheme(preference))
    set({ preference, resolved: resolveTheme(preference) })

    try {
      // 主进程切换 nativeTheme 后，matchMedia 才反映新值，需要再解析一次。
      await window.api.system.setTheme(preference)
      const resolved = resolveTheme(preference)
      applyResolvedTheme(resolved)
      set({ resolved })
    } catch {
      // 主进程不可用时只保留渲染层主题。
    }
  }
}))
