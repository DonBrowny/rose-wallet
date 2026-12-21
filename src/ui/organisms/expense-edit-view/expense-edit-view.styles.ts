import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/59-Expense-edit.html: fields 14 apart under the app bar, the
// message 4 lower, and Save in a footer bar.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  scroll: {
    flex: 1,
  },
  fields: {
    gap: 14,
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28,
  },
  source: {
    gap: 14,
    paddingTop: theme.spacing.xxs,
  },
}))
