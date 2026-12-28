import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { NavigationBar } from './navigation-bar'

/**
 * What ThemeRoot is for Rose's own window, for the share sheet's, which is over another app: it only colours the buttons
 * of the navigation bar, which lie on the sheet. It draws no ground and paints nothing else. The status bar is over the
 * scrim, where Android's white icons can be read in every theme.
 */
export function SheetWindowRoot({ children }: { children: ReactNode }) {
  const { theme, rt } = useUnistyles()

  return (
    <View
      // The theme the sheet is in, for Maestro.
      testID={`share-theme:${rt.themeName}`}
      style={styles.root}
    >
      {children}
      <NavigationBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
})
