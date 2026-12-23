import { BUTTON_HEIGHT } from '@/ui/atoms/button/button.styles'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/11-Manual-entry.html: the amount 30 under the app bar, the category 24
// under it, the keypad 12 from the sides, and Save 10 under the keypad and 18 from the foot.
const FOOTER_PADDING_TOP = 10
const FOOTER_PADDING_BOTTOM = 18

/** Save and the room around it, without the navigation bar: for the story of a toast above it. */
export const ENTRY_FOOTER_HEIGHT = FOOTER_PADDING_TOP + BUTTON_HEIGHT.md + FOOTER_PADDING_BOTTOM

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  scroll: {
    flex: 1,
    // On a small phone the keypad and the phone's keyboard are both there for a few frames. With no height left, Android
    // would take the focus from the name field, and its keyboard would stay up with nothing to close it.
    minHeight: 1,
  },
  top: {
    paddingTop: 30,
    paddingHorizontal: theme.spacing.lg,
    // Of the 24 above the category, 8 stay put, so what scrolls never touches the line under the amount.
    paddingBottom: theme.spacing.xs,
  },
  content: {
    gap: theme.spacing.xl,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: theme.spacing.xxs,
  },
  // A long amount gets the width that is left, and shrinks into it.
  number: {
    flexShrink: 1,
  },
  emptyAmount: {
    color: theme.colors.amountPlaceholder,
  },
  hint: {
    marginTop: 10,
  },
  keypad: {
    paddingHorizontal: theme.spacing.sm,
  },
  // The phone's keyboard covers the navigation bar, so above it the foot has no inset.
  footer: (isKeyboardShown: boolean) => ({
    paddingTop: FOOTER_PADDING_TOP,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: FOOTER_PADDING_BOTTOM + (isKeyboardShown ? 0 : rt.insets.bottom),
  }),
}))
