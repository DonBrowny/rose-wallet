import { saveTheme, themeOrDefault } from '@/theme/saved-theme'
import type { ThemeName } from '@/theme/themes'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVString } from 'react-native-mmkv'
import { UnistylesRuntime } from 'react-native-unistyles'

/** The theme chosen in Settings. Choosing one saves it and repaints every screen at once. */
export function useThemeSetting() {
  const [saved] = useMMKVString(MMKV_KEYS.APP.THEME, storage)

  function setTheme(name: ThemeName) {
    saveTheme(name)
    UnistylesRuntime.setTheme(name)
  }

  return { theme: themeOrDefault(saved), setTheme }
}
