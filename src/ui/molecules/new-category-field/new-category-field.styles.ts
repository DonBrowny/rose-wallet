import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/67-SMS-review-new-typing.html (the close match 8 under the field) and
// 70-Expense-recategorise-naming.html (the preview line 10 under it, its 26 dp tile 10 before the text).
export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.spacing.xs,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  previewText: {
    flex: 1,
  },
}))
