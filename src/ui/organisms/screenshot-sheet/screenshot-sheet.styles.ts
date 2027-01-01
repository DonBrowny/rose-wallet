import { BUTTON_HEIGHT } from '@/ui/atoms/button/button.styles'
import { StyleSheet } from 'react-native-unistyles'

/** The pencil beside the amount, in its 44 dp button (77). */
export const EDIT_ICON_SIZE = 16

/** The blocks where the amount, the merchant and the date will be (75). */
export const SKELETON_BLOCKS = [
  { width: 150, height: 44 },
  { width: 210, height: 20 },
  { width: 160, height: 14 },
] as const

// From the markup of screens 75 to 81. The amount is drawn at 44 (amountLg), the merchant at 19 (titleLg), 8 under it.
export const styles = StyleSheet.create((theme) => ({
  skeleton: {
    gap: theme.spacing.sm,
    marginBottom: 18,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    minHeight: 48,
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexShrink: 1,
    gap: theme.spacing.xxs,
  },
  // A long amount gets the width that is left, and shrinks into it.
  number: {
    flexShrink: 1,
  },
  amountField: {
    marginTop: theme.spacing.xxs,
  },
  merchant: {
    marginTop: theme.spacing.xs,
  },
  field: {
    marginTop: 10,
  },
  categories: {
    marginTop: 18,
  },
  hint: {
    marginTop: theme.spacing.xs,
  },
  category: {
    marginTop: theme.spacing.md,
  },
  // As high as its button, so that nothing moves under the finger when the button goes.
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: BUTTON_HEIGHT.sm,
    marginTop: 14,
  },
  offerText: {
    flex: 1,
  },
  expense: {
    marginTop: 14,
    paddingHorizontal: theme.spacing.sm,
  },
  screenshot: {
    marginTop: 14,
  },
  line: {
    marginTop: 14,
  },
  problem: {
    marginBottom: 14,
  },
  // "Only the first 10 of 14 are read.", under the title of the first of several.
  note: {
    marginBottom: 14,
  },
}))
