import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { themeNames, type ThemeName } from './themes'

const DEFAULT_THEME: ThemeName = 'light'

/** The theme chosen in Settings. Light when none was chosen, or when the saved name is not a theme (any more). */
export function savedTheme(): ThemeName {
  const saved = storage.getString(MMKV_KEYS.APP.THEME)
  return themeNames.find((name) => name === saved) ?? DEFAULT_THEME
}

export function saveTheme(name: ThemeName): void {
  storage.set(MMKV_KEYS.APP.THEME, name)
}
