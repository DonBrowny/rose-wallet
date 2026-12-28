import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// From screen 80: the rupee sign 4 before the amount, and a 2 dp brand line 8 under it, the edge of a focused field.
export const styles = StyleSheet.create((theme) => ({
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
  input: {
    flex: 1,
    paddingHorizontal: 0,
  },
}))

/** The empty 0 is an amount too, so it takes the placeholder colour of large amounts. */
export function amountPlaceholderProps(theme: AppTheme) {
  return { placeholderTextColor: theme.colors.amountPlaceholder }
}
