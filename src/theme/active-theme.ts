import { Appearance } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import { chosenTheme } from './saved-theme'
import { themes, type ThemeName } from './themes'

/** Draws the app in this theme, whatever the phone's mode. It does not save it. */
export function showTheme(name: ThemeName): void {
  // Unistyles throws when it is given a theme while it follows the phone.
  UnistylesRuntime.setAdaptiveThemes(false)
  UnistylesRuntime.setTheme(name)
}

/** Draws the app in the chosen theme, or has it follow the phone when none is chosen. */
export function applyChosenTheme(): void {
  const chosen = chosenTheme()
  if (chosen) return showTheme(chosen)
  // First: a theme shown before has forced its mode on Android, which would give it to Unistyles as the phone's. Android
  // tells Unistyles the phone's own a moment later, and that switches the theme again if they differ.
  Appearance.setColorScheme('unspecified')
  UnistylesRuntime.setAdaptiveThemes(true)
}

/**
 * The theme the app is drawn in now: the chosen one, or Light or Dark by the phone's mode while it follows the phone.
 * For what Android draws itself in the app's colours, such as the time picker of Scan reminders. Light when Unistyles
 * names none of the themes.
 */
export function themeInUse(): ThemeName {
  const name: string | undefined = UnistylesRuntime.themeName
  return name !== undefined && Object.hasOwn(themes, name) ? (name as ThemeName) : 'light'
}
