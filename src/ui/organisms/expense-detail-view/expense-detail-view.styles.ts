import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/58-Expense-detail-sms.html.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingBottom: 28 + rt.insets.bottom,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingHorizontal: theme.spacing.xs,
  },
  body: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
  },
  tile: {
    marginBottom: 18,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
  },
  merchant: {
    marginTop: 10,
  },
  when: {
    marginTop: 3,
  },
  facts: {
    marginTop: 22,
  },
  // What Rose read, and the receipts under it.
  message: {
    marginTop: 14,
  },
  actions: {
    marginTop: 22,
  },
}))
