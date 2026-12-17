import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

// A square touch target, as the boards and screens draw it.
export const ICON_BUTTON_SIZE = 44

// The screens draw the icon of an app bar button at 20.
export const ICON_BUTTON_ICON_SIZE = 20

// A selected button keeps its fill when pressed, so it dims instead.
export const PRESSED_OPACITY = 0.85

/**
 * The icon's colour. Selected, the button is filled like a primary button, so the icon takes
 * actionPrimaryFg. Disabled, selected or not, it takes the disabled foreground.
 */
export function iconButtonColor(color: ColorToken, selected: boolean, disabled: boolean): ColorToken {
  if (disabled) return 'actionDisabledFg'
  if (selected) return 'actionPrimaryFg'
  return color
}

export const styles = StyleSheet.create((theme) => ({
  container: (selected: boolean, pressed: boolean, disabled: boolean) => {
    // Selected is filled like a primary button (4.3:1 or more against the screen in every theme), so
    // no edge is needed. Disabled and selected takes the disabled fill, so it reads as disabled.
    let backgroundColor: string | undefined
    if (selected) backgroundColor = disabled ? theme.colors.actionDisabledBg : theme.colors.actionPrimaryBg
    else if (pressed && !disabled) backgroundColor = theme.colors.statePressedBg

    return {
      width: ICON_BUTTON_SIZE,
      height: ICON_BUTTON_SIZE,
      borderRadius: theme.radius.button,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor,
      opacity: selected && pressed && !disabled ? PRESSED_OPACITY : 1,
    }
  },
}))
