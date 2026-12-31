import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  list: {
    flex: 1,
  },
  content: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
  },
  // Undo is 44 high, as beside the review's count.
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  totalText: {
    flexShrink: 1,
  },
  // 14 under the total and 6 over the list, as 119 draws it.
  offer: {
    marginTop: 14,
    marginBottom: 6,
  },
}))
