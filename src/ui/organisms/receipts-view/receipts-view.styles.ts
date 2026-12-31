import { StyleSheet } from 'react-native-unistyles'

// From screens 99 and 100: the months as the days of All expenses (08), the note 20 under the last row, and with no
// receipt the panel 132 under the bar.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  month: {
    paddingTop: theme.spacing.md,
    marginBottom: theme.spacing.xxs,
  },
  note: {
    marginTop: 20,
  },
  // As All expenses.
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  empty: {
    paddingTop: 132,
    paddingBottom: 26,
  },
}))
