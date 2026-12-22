import { StyleSheet } from 'react-native-unistyles'

export const RESCAN_ICON_SIZE = 18

// From design-handoff/html/screens/16-Message-formats.html.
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
  // The button is 44 around an 18 icon: 13 of it goes into the padding, so the icon ends at the screen's edge.
  rescan: {
    marginRight: -13,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  banner: {
    marginTop: theme.spacing.sm,
  },
  summary: {
    marginTop: theme.spacing.sm,
  },
  // One row, which scrolls sideways from edge to edge. 5 of the 14 above and below is inside it, so that it does not
  // cut off the chips' touch targets (44 high).
  filters: {
    flexGrow: 0,
    marginVertical: 9,
    marginHorizontal: -theme.spacing.lg,
  },
  filterRow: {
    gap: 7,
    paddingVertical: 5,
    paddingHorizontal: theme.spacing.lg,
  },
  gap: {
    height: 11,
  },
  noneInFilter: {
    paddingTop: theme.spacing.xl,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  // Skeleton cards, as high as the summary and a card with three lines of message.
  loading: {
    gap: 11,
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
}))
