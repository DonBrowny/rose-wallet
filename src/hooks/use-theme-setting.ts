import { showTheme } from '@/theme/active-theme'
import { knownTheme, saveTheme } from '@/theme/saved-theme'
import type { ThemeName } from '@/theme/themes'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVString } from 'react-native-mmkv'
import { useUnistyles } from 'react-native-unistyles'

/**
 * The theme setting. `theme` is the chosen one, or the one in use while the app follows the phone. Choosing one saves
 * it and repaints every screen at once; after that only Reset app goes back to following the phone (the user's
 * decision, 24 Dec 2026).
 */
export function useThemeSetting() {
  const [saved] = useMMKVString(MMKV_KEYS.APP.THEME, storage)
  const { rt } = useUnistyles()

  function setTheme(name: ThemeName) {
    saveTheme(name)
    showTheme(name)
  }

  return { theme: knownTheme(saved) ?? knownTheme(rt.themeName) ?? 'light', setTheme }
}
