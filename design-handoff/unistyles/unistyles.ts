/**
 * Unistyles v3 entry point. Import once, before any component renders (App.tsx / app/_layout.tsx):
 *
 *   import './unistyles/unistyles'
 *
 * Switch theme at runtime (e.g. from Settings):
 *
 *   import { UnistylesRuntime } from 'react-native-unistyles'
 *   UnistylesRuntime.setTheme('dark')
 */
import { StyleSheet } from 'react-native-unistyles';
import { light, dark, extraDark } from './theme';

const appThemes = { light, dark, extraDark };

const breakpoints = {
  xs: 0,
  sm: 360, // small Android handsets
  md: 412, // the design width
  lg: 600, // large phones / small tablets
} as const;

type AppThemes = typeof appThemes;
type AppBreakpoints = typeof breakpoints;

declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}

StyleSheet.configure({
  themes: appThemes,
  breakpoints,
  settings: {
    // Light is the default. Dark and Extra dark are separate choices rather than light/dark pairs,
    // so adaptiveThemes stays off: the user picks one in Settings › Appearance.
    initialTheme: 'light',
  },
});

export { light, dark, extraDark };
export type { AppTheme, ThemeName } from './theme';
