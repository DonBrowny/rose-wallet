import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/09-History.html: the average 12 below the bar, the chart 26 below it, the
// months 24 below the chart and the note 22 below them.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
    marginTop: 9,
  },
  figures: {
    marginTop: theme.spacing.xs,
  },
  chart: {
    marginTop: 26,
  },
  rows: {
    marginTop: theme.spacing.xl,
  },
  rowsLabel: {
    marginBottom: 6,
  },
  note: {
    marginTop: 22,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  // The empty state keeps the note, and its export, below it.
  emptyContent: {
    paddingBottom: 28 + rt.insets.bottom,
  },
  emptyNote: {
    marginTop: theme.spacing.xl,
    marginHorizontal: theme.spacing.lg,
  },
  // Skeleton rows as tall as a MonthRow: 14 above and below two lines of text.
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 17,
  },
  loadingText: {
    gap: 9,
  },
}))
