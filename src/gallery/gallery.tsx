import { useEffect } from 'react'
import { UnistylesRuntime } from 'react-native-unistyles'
import StorybookUIRoot from '../../.rnstorybook'

// The component gallery: on-device Storybook. Only the dev-only route `/gallery` loads this file.
export function Gallery() {
  useEffect(() => {
    const appThemeName = UnistylesRuntime.themeName

    // The theme switch changes the theme of the whole app. Put the app's theme back on the way out.
    return () => {
      if (appThemeName && UnistylesRuntime.themeName !== appThemeName) {
        UnistylesRuntime.setTheme(appThemeName)
      }
    }
  }, [])

  return <StorybookUIRoot />
}
