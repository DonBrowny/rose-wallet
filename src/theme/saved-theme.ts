import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { themeNames, type ThemeName } from './themes'

/** The theme with this name, or none when there is no such theme (any more), or no name. */
export function knownTheme(name: string | undefined): ThemeName | undefined {
  return themeNames.find((known) => known === name)
}

/** The theme chosen in Settings. With none, or System, the app follows the phone: Light, or Dark in its dark mode. */
export function chosenTheme(): ThemeName | undefined {
  return knownTheme(storage.getString(MMKV_KEYS.APP.THEME))
}

/** Only for a theme the user has chosen: from then on the app no longer follows the phone. */
export function saveTheme(name: ThemeName): void {
  storage.set(MMKV_KEYS.APP.THEME, name)
}

/** Back to System, which is no saved theme: the same as before one was ever chosen. */
export function forgetTheme(): void {
  storage.remove(MMKV_KEYS.APP.THEME)
}
