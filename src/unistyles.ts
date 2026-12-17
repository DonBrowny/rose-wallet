import { StyleSheet } from 'react-native-unistyles'
import { dark } from './theme/dark'
import { extraDark } from './theme/extra-dark'
import { light } from './theme/light'

const appThemes = { light, dark, extraDark }

const breakpoints = {
  xs: 0,
  sm: 360, // small Android handsets
  md: 412, // the design width
  lg: 600, // large phones and small tablets
} as const

type AppThemes = typeof appThemes
type AppBreakpoints = typeof breakpoints

// Every registered theme. The component gallery builds its theme switch from this list.
export const themeNames = Object.keys(appThemes) as (keyof AppThemes)[]

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesThemes extends AppThemes {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}

StyleSheet.configure({
  settings: {
    // Not following the phone's light or dark setting yet: that is decided with the Theme setting.
    initialTheme: 'light',
  },
  breakpoints,
  themes: appThemes,
})
