import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/60-Expense-recategorise.html: four columns 8 apart, the switch 14
// below the grid. The sheet puts its actions 16 below.
export const RECATEGORISE_COLUMNS = 4

export const styles = StyleSheet.create((theme) => ({
  grid: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  cell: {
    flex: 1,
    minWidth: 0,
  },
  option: {
    flexGrow: 1,
  },
  switch: {
    marginTop: 14,
  },
}))
