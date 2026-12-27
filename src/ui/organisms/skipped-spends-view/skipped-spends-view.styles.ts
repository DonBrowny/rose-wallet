import { StyleSheet } from 'react-native-unistyles'

// The list as in ScanResultView, which has the same rows; the states as in Past imports.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg + rt.insets.bottom,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  loading: {
    gap: 10,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
