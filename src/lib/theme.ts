import type { ResolvedTheme, ThemePreference } from '@/types/theme'

export const THEME_STORAGE_KEY = 'tabflow.theme'
export const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)'

export function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // localStorage 不可用时按跟随系统处理。
  }
  return 'system'
}

export function writeThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // 忽略写入失败，设置只在本会话生效。
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia(THEME_MEDIA_QUERY).matches
}

/** 把解析后的主题写到 <html> 上，CSS 变量与 color-scheme 同步切换。 */
export function applyResolvedTheme(resolved: ResolvedTheme): void {
  const root = document.documentElement
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
}

/** 偏好 → 实际主题；system 取决于当前系统外观。 */
export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return preference
}
