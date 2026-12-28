import { isShareInFront, onShareEvent, rememberShareTheme } from '@/services/share/rose-share'
import { DefaultTheme, ThemeProvider } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import type { AppTheme } from '../light'
import { paintSystem } from '../paint-system'
import { chosenTheme } from '../saved-theme'
import { rememberSplashTheme } from '../splash-theme'
import { NavigationBar } from './navigation-bar'

/** What the Stack draws itself: the ground of a screen while it slides in, before its own is there. */
function navigationTheme(theme: AppTheme): ComponentProps<typeof ThemeProvider>['value'] {
  const { colors } = theme
  return {
    ...DefaultTheme,
    dark: theme.mode === 'dark',
    colors: {
      primary: colors.brandLink,
      background: colors.bgScreen,
      card: colors.bgScreen,
      text: colors.textPrimary,
      border: colors.lineDefault,
      notification: colors.danger,
    },
  }
}

const onWindowChange = (listener: () => void) => onShareEvent('onWindowChange', listener)

/**
 * Everything around the screens that follows the theme but is not a Unistyles style: the ground under them, the
 * Stack's own colours, the icons of the status and navigation bars, and Android's own dialogs. The bars keep the
 * theme's icons behind a sheet, a dialog and the tour: the scrim darkens a light screen, but not enough for white ones.
 */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const { theme, rt } = useUnistyles()
  // No theme is chosen. Also a dependency below: choosing the theme in use changes only this.
  const followsPhone = rt.hasAdaptiveThemes
  const barStyle = theme.mode === 'dark' ? 'light' : 'dark'
  // The calls below paint the window in front. With the share sheet over another app that is not this one, so they wait
  // for Rose to come back, and then paint again: the theme can have changed meanwhile.
  const isCovered = useSyncExternalStore(onWindowChange, isShareInFront)

  useEffect(() => {
    if (isCovered) return
    paintSystem(theme, { followsPhone })
    // At each start and each change: so also after an update from a version without it, and after Reset app data, which
    // starts the app again. The chosen theme, because the gallery shows others without choosing them.
    rememberSplashTheme(chosenTheme())
    rememberShareTheme(chosenTheme())
  }, [theme, followsPhone, isCovered])

  return (
    <ThemeProvider value={navigationTheme(theme)}>
      <View
        // The theme the app is really in, for Maestro: the mark in Settings shows only what was saved.
        testID={`app-theme:${rt.themeName}`}
        style={styles.ground}
      >
        {children}
      </View>
      {isCovered ? null : (
        <>
          <StatusBar style={barStyle} />
          <NavigationBar style={barStyle} />
        </>
      )}
    </ThemeProvider>
  )
}

const styles = StyleSheet.create((theme) => ({
  ground: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
  },
}))
