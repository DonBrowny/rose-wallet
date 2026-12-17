import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/08-All-expenses.html: the day in the label token (11 px capitals,
// textSubtle) and the day's total in meta (11.5 px drawn), textSubtle, on one baseline, 4 above the
// first row. The Molecules board draws the day at 11.5 px, weight 600, 0.08em; the screens win.
export const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.xxs,
  },
  title: {
    flexShrink: 1,
  },
}))
