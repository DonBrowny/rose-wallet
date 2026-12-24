import { StyleSheet, UnistylesRuntime } from 'react-native-unistyles'
import { chosenTheme } from './theme/saved-theme'
import { themes } from './theme/themes'

// Every registered theme. The component gallery builds its theme switch from this list.
export { themeNames } from './theme/themes'

const breakpoints = {
  xs: 0,
  sm: 360, // small Android handsets
  md: 412, // the design width
  lg: 600, // large phones and small tablets
} as const

type AppThemes = typeof themes
type AppBreakpoints = typeof breakpoints

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesThemes extends AppThemes {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}

/**
 * The theme chosen in Settings, read before anything is drawn. Until one is chosen the app follows the phone, live:
 * Unistyles then draws the theme named `light` or `dark`, so those two names must stay. A phone that does not say which
 * mode it is in gets Light: Unistyles would stop the app there.
 */
function startSettings() {
  const chosen = chosenTheme()
  if (!chosen && UnistylesRuntime.colorScheme !== 'unspecified') return { adaptiveThemes: true }
  return { initialTheme: chosen ?? 'light' } as const
}

StyleSheet.configure({
  settings: startSettings(),
  breakpoints,
  themes,
})
