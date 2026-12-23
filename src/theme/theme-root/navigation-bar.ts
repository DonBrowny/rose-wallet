import { requireOptionalNativeModule } from 'expo'
import { useEffect } from 'react'

interface NavigationBarProps {
  /** The colour of the buttons: light ones on a dark theme. */
  style: 'light' | 'dark'
}

interface ExpoNavigationBar {
  setStyle: (style: NavigationBarProps['style']) => Promise<void>
}

/**
 * The buttons of Android's navigation bar, in every window of the app (a dialog has its own).
 *
 * It calls the native part of expo-navigation-bar, not the library's component: that one remembers the last style and
 * does not send it again, so a dark theme was lost when Android made a new window while the app's process lived on
 * (the font or display size changed with the app in the background). Here every mount sends it.
 * A development build made before #125 has no native part: there the buttons follow the phone.
 */
export function NavigationBar({ style }: NavigationBarProps) {
  useEffect(() => {
    // It fails only without a window to paint, and the next one mounts this again.
    requireOptionalNativeModule<ExpoNavigationBar>('ExpoNavigationBar')
      ?.setStyle(style)
      .catch(() => {})
  }, [style])

  return null
}
