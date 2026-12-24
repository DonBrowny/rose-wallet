import { requireOptionalNativeModule } from 'expo'
import type { ThemeName } from './themes'

interface RoseSplash {
  setTheme: (name: ThemeName | null) => Promise<void>
}

/**
 * Has the splash screen of the next cold start drawn in the chosen theme (modules/rose-splash). Android draws it before
 * the app runs, so it keeps the choice itself, from Android 12 on. With none chosen it forgets it: the splash then
 * follows the phone's dark mode, as the app does, and as it always does before Android 12.
 * A development build made before #189 has no native part: there the splash stays as it was built.
 */
export function rememberSplashTheme(chosen: ThemeName | undefined): void {
  // Only a colour and an image. When Android does not take it, the next start of the app tries again.
  requireOptionalNativeModule<RoseSplash>('RoseSplash')
    ?.setTheme(chosen ?? null)
    .catch(() => {})
}
