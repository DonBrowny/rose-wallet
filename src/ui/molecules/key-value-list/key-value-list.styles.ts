import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/10-Expense-detail.html: a surface1 card with a lineDefault edge,
// rows 13 above and below and 15 at the sides, a lineSubtle rule between them. The key is a caption
// (12.5 px drawn) in textSubtle, the value body (13.5 px drawn) in textSecondary. 58-Expense-detail-sms
// keeps 16 between a long value and its key, and lines the value up on the right.
export const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  key: {
    flexShrink: 0,
  },
  // The rest of the row, not the width of the text: a box sized to the text can be rounded a pixel
  // short of it on Android, and the last word then wraps onto a line that is cut off.
  value: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
}))
