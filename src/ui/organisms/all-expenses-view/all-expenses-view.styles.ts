import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/08-All-expenses.html: each day 16 below the one before, its header
// 4 above its rows, the list padded 20 at the sides and clear of the add button at the foot.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 104 + rt.insets.bottom,
  },
  header: {
    paddingTop: theme.spacing.md,
    marginBottom: theme.spacing.xxs,
  },
  // Skeleton rows: a day header's label, then rows as tall as a compact ExpenseRow (12 above and below a 36 tile).
  loadingLabel: {
    marginTop: theme.spacing.md + 3,
    marginBottom: theme.spacing.xs,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 12,
  },
  loadingText: {
    flex: 1,
    gap: 7,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  // lift: how far a toast at the foot of the screen pushes it up.
  fab: (lift: number) => ({
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.xl + rt.insets.bottom + lift,
  }),
}))
