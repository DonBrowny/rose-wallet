import { DISPLAY_BLEED } from '@/ui/atoms/text/text.styles'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/07-Categories.html: the total 6 below the bar, the split 14 below the total,
// the rows 20 below the split.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingTop: 6,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  total: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 9,
  },
  // Display text is padded against clipping, which lifts its baseline above the one it draws on.
  across: {
    top: DISPLAY_BLEED,
  },
  split: {
    marginTop: 14,
  },
  rows: {
    marginTop: theme.spacing.lg,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  // Skeleton rows as tall as a CategoryRow: 13 above and below a 36 tile.
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 13,
  },
  loadingText: {
    flex: 1,
    gap: 9,
  },
}))
