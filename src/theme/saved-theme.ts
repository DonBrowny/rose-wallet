import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { themeNames, type ThemeName } from './themes'

const DEFAULT_THEME: ThemeName = 'light'

/** The theme with this name, or Light when there is no such theme (any more), or no name. */
export function themeOrDefault(name: string | undefined): ThemeName {
  return themeNames.find((known) => known === name) ?? DEFAULT_THEME
}

/** The theme chosen in Settings: Light until one is. */
export function savedTheme(): ThemeName {
  return themeOrDefault(storage.getString(MMKV_KEYS.APP.THEME))
}

export function saveTheme(name: ThemeName): void {
  storage.set(MMKV_KEYS.APP.THEME, name)
}
