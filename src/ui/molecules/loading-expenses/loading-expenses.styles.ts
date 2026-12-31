import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  // A day header's label, then rows as tall as a compact ExpenseRow (12 above and below a 36 tile).
  label: {
    marginTop: theme.spacing.md + 3,
    marginBottom: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    gap: 7,
  },
}))
