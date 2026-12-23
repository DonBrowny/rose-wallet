import { requireOptionalNativeModule } from 'expo'
import type { ComponentType } from 'react'

interface NavigationBarProps {
  /** The colour of the buttons: light ones on a dark theme. */
  style: 'light' | 'dark'
}

/**
 * Android's navigation bar, in every window of the app (a dialog has its own). Importing expo-navigation-bar throws in
 * a development build made before #125, which does not have its native part: there the buttons follow the phone.
 */
export const NavigationBar: ComponentType<NavigationBarProps> = requireOptionalNativeModule('ExpoNavigationBar')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('expo-navigation-bar') as typeof import('expo-navigation-bar')).NavigationBar
  : () => null
