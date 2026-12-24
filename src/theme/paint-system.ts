import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import type { AppTheme } from './light'

/**
 * Gives Android the theme's side: its own dialogs in light or dark ("Already recorded?" in the SMS review), and the
 * window behind the app in the screens' colour, which shows until the first screen is drawn.
 *
 * While the app follows the phone, Android keeps its own mode, which is the theme's already. Forced, it would give the
 * app that mode as the phone's, and the app could no longer follow it.
 */
export function paintSystem(theme: AppTheme, { followsPhone }: { followsPhone: boolean }): void {
  Appearance.setColorScheme(followsPhone ? 'unspecified' : theme.mode)
  // Only a colour behind the app: without an activity to paint (the app is closing) there is nothing to do.
  SystemUI.setBackgroundColorAsync(theme.colors.bgScreen).catch(() => {})
}
