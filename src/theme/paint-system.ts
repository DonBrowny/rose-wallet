import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import type { AppTheme } from './light'

/**
 * Gives Android the theme's side: its own dialogs in light or dark (the SMS access and "add without a category"
 * alerts), and the window behind the app in the screens' colour, which shows until the first screen is drawn.
 */
export function paintSystem(theme: AppTheme): void {
  Appearance.setColorScheme(theme.mode)
  // Only a colour behind the app: without an activity to paint (the app is closing) there is nothing to do.
  SystemUI.setBackgroundColorAsync(theme.colors.bgScreen).catch(() => {})
}
