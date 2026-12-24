import { UnistylesRuntime } from 'react-native-unistyles'
import { chosenTheme } from './saved-theme'
import type { ThemeName } from './themes'

/** Draws the app in this theme, whatever the phone's mode. It does not save it. */
export function showTheme(name: ThemeName): void {
  // Unistyles throws when it is given a theme while it follows the phone.
  UnistylesRuntime.setAdaptiveThemes(false)
  UnistylesRuntime.setTheme(name)
}

/** Draws the app in the chosen theme, or has it follow the phone when none is chosen. */
export function applyChosenTheme(): void {
  const chosen = chosenTheme()
  if (chosen) showTheme(chosen)
  else UnistylesRuntime.setAdaptiveThemes(true)
}
