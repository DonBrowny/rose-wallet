import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * brand: a link in brandLink. muted: a way out that should not compete, in textMuted (Skip tour).
 * destructive: a link that removes something, in dangerOnBg.
 */
export type TextButtonTone = 'brand' | 'muted' | 'destructive'

const TONE_COLORS: Record<TextButtonTone, ColorToken> = {
  brand: 'brandLink',
  muted: 'textMuted',
  destructive: 'dangerOnBg',
}

// The screens draw a text button 44 high at least, with its icon 6 from its label. They draw the icon
// at 15; it is 16 here, as in Button.
export const MIN_TOUCH_TARGET = 44
export const TEXT_BUTTON_ICON_SIZE = 16
const ICON_GAP = 6

// A text button has no fill to change, so it dims when pressed.
export const PRESSED_OPACITY = 0.6

/** The colour of the label and the icon. */
export function textButtonColor(tone: TextButtonTone, disabled: boolean): ColorToken {
  if (disabled) return 'actionDisabledFg'
  return TONE_COLORS[tone]
}

export const styles = StyleSheet.create((theme) => ({
  container: (pressed: boolean, disabled: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: ICON_GAP,
    minHeight: MIN_TOUCH_TARGET,
    opacity: pressed && !disabled ? PRESSED_OPACITY : 1,
  }),
  // Only the colour: Text sets the font.
  label: (color: ColorToken) => ({
    color: theme.colors[color],
  }),
}))
