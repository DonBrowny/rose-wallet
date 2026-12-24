import { applyChosenTheme } from '@/theme/active-theme'
import { forgetTheme, knownTheme, saveTheme } from '@/theme/saved-theme'
import { SYSTEM, type ThemeChoice } from '@/theme/themes'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVString } from 'react-native-mmkv'

/** The theme setting: System until a theme is chosen. A choice is kept, and repaints every screen at once. */
export function useThemeSetting() {
  const [saved] = useMMKVString(MMKV_KEYS.APP.THEME, storage)

  function setTheme(choice: ThemeChoice) {
    if (choice === SYSTEM) forgetTheme()
    else saveTheme(choice)
    applyChosenTheme()
  }

  const theme: ThemeChoice = knownTheme(saved) ?? SYSTEM
  return { theme, setTheme }
}
