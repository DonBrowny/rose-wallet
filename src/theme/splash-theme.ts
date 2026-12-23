import { requireOptionalNativeModule } from 'expo'
import type { ThemeName } from './themes'

interface RoseSplash {
  setTheme: (name: ThemeName) => Promise<void>
}

/**
 * Has the splash screen of the next cold start drawn in this theme (modules/rose-splash). Android draws it before the
 * app runs, so it keeps the choice itself, from Android 12 on; before that the splash follows the phone's dark mode.
 * A development build made before #189 has no native part: there the splash stays as it was built.
 */
export function rememberSplashTheme(name: ThemeName): void {
  // Only a colour and an image. When Android does not take it, the next start of the app tries again.
  requireOptionalNativeModule<RoseSplash>('RoseSplash')
    ?.setTheme(name)
    .catch(() => {})
}
