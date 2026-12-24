import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/04-Home.html.
export const styles = StyleSheet.create((theme, rt) => ({
  // Fills the screen: the tour's layer covers it, under the status bar too.
  screen: {
    flex: 1,
  },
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
  banners: {
    marginTop: theme.spacing.sm,
  },
  // 62: as far under the strip as a banner.
  gettingStarted: {
    marginTop: theme.spacing.sm,
  },
  skeleton: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
  },
  error: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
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
  // lift: how far a toast at the foot of the screen pushes it up.
  fab: (lift: number) => ({
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.xl + rt.insets.bottom + lift,
  }),
}))
