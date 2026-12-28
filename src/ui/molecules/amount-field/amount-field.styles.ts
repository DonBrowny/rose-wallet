import { DISPLAY_BLEED } from '@/ui/atoms/text/text.styles'
import { StyleSheet } from 'react-native-unistyles'

// From screen 80: the rupee sign 4 before the amount, and a 2 dp brand line 8 under it, the edge of a focused field.
export const styles = StyleSheet.create((theme, rt) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.spacing.xxs,
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.brand,
  },
  // On the line the digits stand on: an input has no baseline to align with.
  sign: {
    paddingBottom: 13,
  },
  number: {
    flex: 1,
  },
  // The height of its line of text. Left to itself, Android makes an empty input higher, and the sheet would jump at the
  // first digit.
  input: {
    height: theme.typography.amountLg.lineHeight * rt.fontScale + 2 * DISPLAY_BLEED,
    paddingHorizontal: 0,
    textAlignVertical: 'center',
  },
  // Where the input draws its text.
  empty: {
    position: 'absolute',
    top: DISPLAY_BLEED,
    left: 0,
  },
  zero: {
    color: theme.colors.amountPlaceholder,
  },
}))
