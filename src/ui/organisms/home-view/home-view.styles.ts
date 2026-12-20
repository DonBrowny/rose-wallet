import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/04-Home.html.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  // Room to scroll the last row clear of the add button.
  content: {
    paddingBottom: 104 + rt.insets.bottom,
  },
  body: {
    paddingHorizontal: theme.spacing.lg,
  },
  gauge: {
    marginTop: 14,
    marginBottom: 10,
  },
  section: {
    marginTop: 26,
  },
  categories: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 13,
  },
  recent: {
    marginTop: 6,
  },
  fab: {
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.xl + rt.insets.bottom,
  },
}))
