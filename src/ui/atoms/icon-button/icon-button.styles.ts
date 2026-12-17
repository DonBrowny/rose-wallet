import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

// A square touch target, as the boards and screens draw it.
export const ICON_BUTTON_SIZE = 44

// The screens draw the icon of an app bar button at 20.
export const ICON_BUTTON_ICON_SIZE = 20

// A selected button keeps its fill when pressed, so it dims instead.
export const PRESSED_OPACITY = 0.85

/** The icon's colour: the button's own colour, brandOnSelected on the selected fill, or the disabled colour. */
export function iconButtonColor(color: ColorToken, selected: boolean, disabled: boolean): ColorToken {
  if (disabled) return 'actionDisabledFg'
  if (selected) return 'brandOnSelected'
  return color
}

export const styles = StyleSheet.create((theme) => ({
  container: (selected: boolean, pressed: boolean, disabled: boolean) => {
    let backgroundColor: string | undefined
    if (selected) backgroundColor = theme.colors.surfaceSelected
    else if (pressed && !disabled) backgroundColor = theme.colors.brandHoverBg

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
