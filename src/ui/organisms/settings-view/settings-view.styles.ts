import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/12-Settings.html: each group's label 24 above it (16 for the first) and 10
// below, the cards 20 from the sides, 28 below the last.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  group: {
    gap: 10,
  },
  label: (first: boolean) => ({
    marginTop: first ? theme.spacing.md : theme.spacing.xl,
  }),
}))
