import { StyleSheet } from 'react-native-unistyles'
import { savedTheme } from './theme/saved-theme'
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

StyleSheet.configure({
  settings: {
    // The theme chosen in Settings, read before anything is drawn. The app does not follow the phone's light or dark
    // setting (decided with the Theme setting, #125).
    initialTheme: savedTheme,
  },
  breakpoints,
  themes,
})
