import { StyleSheet } from 'react-native-unistyles'

export const CLEAR_ICON_SIZE = 30

// From design-handoff/html/screens/13, 14 and 15.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 22 + rt.insets.bottom,
  },
  // The buttons at the foot keep clear of the navigation bar.
  aboveActions: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 22,
  },
  banners: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.md,
  },
  // Undo is 44 high: the row takes that in place of the 14 drawn above and below its text.
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listHead: {
    paddingBottom: 14,
  },
  gap: {
    height: 11,
  },
  skipped: {
    alignSelf: 'center',
    marginTop: theme.spacing.sm,
  },
  clear: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 10,
  },
  clearTitle: {
    marginTop: theme.spacing.sm,
  },
  clearText: {
    marginTop: theme.spacing.xxs,
  },
  // Button lines itself up at the start (alignSelf flex-start), so it is centred here.
  clearAction: {
    marginTop: 18,
    alignSelf: 'center',
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  loading: {
    gap: 14,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
