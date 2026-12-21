import { StyleSheet } from 'react-native-unistyles'

export const RESCAN_ICON_SIZE = 18

// From design-handoff/html/screens/16-Message-formats.html.
export const styles = StyleSheet.create((theme, rt) => ({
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
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginVertical: 14,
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
