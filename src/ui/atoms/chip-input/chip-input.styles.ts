import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/67-SMS-review-new-typing.html and 70-Expense-recategorise-naming.html.
// The Atoms board draws it 1 px edged on surfaceSelected; the screens draw it 1.5 px on surface2.
export const CHIP_INPUT_HEIGHT = 44
export const CONFIRM_SIZE = 36
// The confirm button is 36 across; this much more on every side makes its touch target 44.
export const CONFIRM_HIT_SLOP = (CHIP_INPUT_HEIGHT - CONFIRM_SIZE) / 2

export const styles = StyleSheet.create((theme) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    height: CHIP_INPUT_HEIGHT,
    paddingStart: theme.spacing.sm,
    paddingEnd: theme.spacing.xxs,
    borderRadius: theme.radius.chip,
    borderWidth: 1.5,
    borderColor: theme.colors.brand,
    backgroundColor: theme.colors.surface2,
  },
  // Layout only: the type comes from Text's stylesheet (see ChipInput).
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  counter: {
    color: theme.colors.textSubtle,
  },
  confirm: (enabled: boolean, pressed: boolean) => {
    let backgroundColor = theme.colors.actionDisabledBg
    if (enabled) backgroundColor = pressed ? theme.colors.actionPrimaryPressed : theme.colors.actionPrimaryBg

    return {
      width: CONFIRM_SIZE,
      height: CONFIRM_SIZE,
      borderRadius: theme.radius.chip,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor,
    }
  },
}))
