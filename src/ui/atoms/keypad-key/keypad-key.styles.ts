import { StyleSheet } from 'react-native-unistyles'

/** A digit (or the decimal point), or the key that deletes the last digit. */
export type KeypadKeyKind = 'digit' | 'delete'

// Sizes from 11-Manual-entry: keys 52 high in a three-column grid, md corners, no fill until pressed.
export const KEY_HEIGHT = 52
export const DELETE_ICON_SIZE = 20

export const styles = StyleSheet.create((theme) => ({
  key: (pressed: boolean) => ({
    flex: 1,
    height: KEY_HEIGHT,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: pressed ? theme.colors.surfaceSelected : undefined,
  }),
  label: (disabled: boolean) => ({
    color: disabled ? theme.colors.actionDisabledFg : theme.colors.textPrimary,
  }),
}))
