import { app, BrowserWindow, nativeTheme } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ResolvedTheme, ThemePreference } from '../../src/types/theme'
import { isThemePreference } from '../../src/types/theme'

const TITLE_BAR_HEIGHT = 46

/** 与渲染层 `--color-ink` 保持一致，避免窗口底色与页面错开。 */
const PALETTES: Record<ResolvedTheme, { background: string; symbol: string }> = {
  dark: { background: '#08090b', symbol: '#c9ccd6' },
  light: { background: '#f6f4ef', symbol: '#3a3f49' }
}

let preference: ThemePreference = 'system'
let loaded = false

function themeFile(): string {
  return join(app.getPath('userData'), 'theme.json')
}

/** 启动时读取上次选择；文件缺失或损坏时回落到跟随系统。 */
export function loadThemePreference(): ThemePreference {
  if (loaded) return preference
  loaded = true
  try {
    const raw = JSON.parse(readFileSync(themeFile(), 'utf8')) as { preference?: unknown }
    if (isThemePreference(raw.preference)) preference = raw.preference
  } catch {
    // 首次启动或文件损坏，使用默认值。
  }
  return preference
}

export function getThemePreference(): ThemePreference {
  return preference
}

export function currentResolvedTheme(): ResolvedTheme {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
}

export interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
}

const themeListeners = new Set<(state: ThemeState) => void>()

export function getThemeState(): ThemeState {
  return { preference, resolved: currentResolvedTheme() }
}

/** 主题变化（手动切换或系统外观变化）时通知所有窗口。 */
export function subscribeThemeChanged(listener: (state: ThemeState) => void): () => void {
  themeListeners.add(listener)
  return () => themeListeners.delete(listener)
}

function broadcastTheme(): void {
  const state = getThemeState()
  for (const listener of themeListeners) {
    try {
      listener(state)
    } catch (error) {
      console.error('[tabflow] 主题订阅回调失败', error)
    }
  }
}

export function themeWindowBackground(theme: ResolvedTheme): string {
  return PALETTES[theme].background
}

/**
 * 把偏好同步给 Electron：nativeTheme.themeSource 同时驱动渲染层的
 * `prefers-color-scheme`、Windows 标题栏按钮配色和 macOS 原生控件。
 */
export function applyWindowTheme(): void {
  if (nativeTheme.themeSource !== preference) {
    nativeTheme.themeSource = preference
  }
  const palette = PALETTES[currentResolvedTheme()]

  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) continue
    window.setBackgroundColor(palette.background)
    if (process.platform !== 'darwin') {
      try {
        window.setTitleBarOverlay({
          color: palette.background,
          symbolColor: palette.symbol,
          height: TITLE_BAR_HEIGHT
        })
      } catch {
        // 无边框窗口不支持时忽略。
      }
    }
  }
}

export function setThemePreference(next: ThemePreference): {
  preference: ThemePreference
  resolved: ResolvedTheme
} {
  preference = next
  loaded = true
  applyWindowTheme()

  try {
    writeFileSync(themeFile(), `${JSON.stringify({ preference }, null, 2)}\n`, 'utf8')
  } catch (error) {
    console.error('[tabflow] 保存主题设置失败', error)
  }

  broadcastTheme()
  return { preference, resolved: currentResolvedTheme() }
}

/** 系统外观变化：刷新窗口底色 / 标题栏，并通知渲染层重新解析主题。 */
export function handleSystemThemeChange(): void {
  applyWindowTheme()
  broadcastTheme()
}

export { TITLE_BAR_HEIGHT }
