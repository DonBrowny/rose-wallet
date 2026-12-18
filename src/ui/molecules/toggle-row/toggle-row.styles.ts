import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/60-Expense-recategorise.html (the second round's SwitchRow): a
// surface1 card with a lineDefault edge, 12 above and below and 14 at the sides, at least 56 high. The
// label (13.5 px drawn, so body) and a meta second line in textSubtle, 12 before the toggle. Without
// the card the row keeps the touch target and the gap only.
export const TOGGLE_ROW_MIN_HEIGHT = 56
const PLAIN_MIN_HEIGHT = 44

export const styles = StyleSheet.create((theme) => ({
  row: (framed: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: framed ? TOGGLE_ROW_MIN_HEIGHT : PLAIN_MIN_HEIGHT,
    ...(framed
      ? {
          paddingVertical: theme.spacing.sm,
          paddingHorizontal: 14,
          borderWidth: 1,
          borderColor: theme.colors.lineDefault,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface1,
        }
      : {}),
    ...(pressed ? { backgroundColor: theme.colors.statePressedBg } : {}),
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  // Only the colour: Text sets the font.
  label: (disabled: boolean) => ({
    color: disabled ? theme.colors.actionDisabledFg : theme.colors.textPrimary,
  }),
  description: {
    marginTop: 2,
  },
}))
