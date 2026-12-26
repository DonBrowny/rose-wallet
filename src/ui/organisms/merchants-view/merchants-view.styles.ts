import { StyleSheet } from 'react-native-unistyles'

// The search field sits 4 under the bar, as the intro of Settings › Categories, and stays there while the list scrolls.
// A heading has the room of that screen's labels, 22 above and 10 below, and the first one of the list less above it.
export const MERCHANTS_CLEAR_ICON_SIZE = 17

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  search: {
    paddingTop: theme.spacing.xxs,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
  },
  // The 44 dp Clear button inside the field's 14 dp padding: its icon ends where the padding does.
  clear: {
    marginRight: -13,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  heading: (first: boolean) => ({
    paddingTop: first ? theme.spacing.sm : 22,
    paddingBottom: theme.spacing.xxs,
  }),
  noMatch: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  loading: {
    flex: 1,
  },
  state: {
    flex: 1,
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
}))
