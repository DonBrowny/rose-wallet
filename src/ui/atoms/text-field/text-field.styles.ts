import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

/** What the field's edge shows: resting, focused (brand), error (danger) or disabled. */
export type TextFieldState = 'default' | 'focused' | 'error' | 'disabled'

// The screens draw the field 48 high with 14 of padding (30-Import-password, 31-Import-password-wrong).
// The Atoms board and the handoff recipe say 46 and 13; the screens win.
export const FIELD_HEIGHT = 48
const FIELD_PADDING = 14
// Above and below the lines of a field that grows.
const MULTILINE_PADDING = 12

// Focused and error draw a 1 px border plus a 1 px ring of the same colour: a 2 px edge. The padding
// gives up the extra pixel, so the text does not move when the edge thickens.
function edge(state: TextFieldState) {
  const width = state === 'focused' || state === 'error' ? 2 : 1
  return { borderWidth: width, paddingHorizontal: FIELD_PADDING + 1 - width }
}

export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: 7,
  },
  // Over several lines the field grows with its text.
  field: (state: TextFieldState, multiline: boolean) => ({
    ...edge(state),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...(multiline ? { minHeight: FIELD_HEIGHT } : { height: FIELD_HEIGHT }),
    borderRadius: theme.radius.md,
    borderColor: {
      default: theme.colors.lineStrong,
      focused: theme.colors.brand,
      error: theme.colors.danger,
      disabled: theme.colors.lineDefault,
    }[state],
    backgroundColor: state === 'disabled' ? theme.colors.actionDisabledBg : theme.colors.surface2,
  }),
  // Font, size and line height come from Text's body style (see text-field.tsx); this sets the rest.
  input: (disabled: boolean, multiline: boolean) => ({
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: multiline ? MULTILINE_PADDING : 0,
    paddingHorizontal: 0,
    textAlignVertical: 'center',
    color: disabled ? theme.colors.actionDisabledFg : theme.colors.textPrimary,
  }),
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  messageText: {
    flexShrink: 1,
  },
}))

/**
 * The colours a TextInput takes as props, not styles: placeholder, cursor and selection. TextField
 * passes this to withUnistyles, so they follow the theme like a style does.
 */
export function inputColorProps(theme: AppTheme) {
  return {
    placeholderTextColor: theme.colors.textSubtle,
    cursorColor: theme.colors.brand,
    selectionColor: theme.colors.brandEdge,
    selectionHandleColor: theme.colors.brand,
  }
}
