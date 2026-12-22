import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/01-Main, 02 and 03: the page is padded 26 at the top, 24 at the sides and
// 22 at the bottom; the step bars sit 30 above the content. The actions stay at the foot while the content
// scrolls.
const PADDING_TOP = 26
const PADDING_BOTTOM = 22
const BARS_GAP = 30

export const styles = StyleSheet.create((theme, rt) => ({
  page: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  bars: {
    marginTop: PADDING_TOP,
    marginBottom: BARS_GAP,
    marginHorizontal: theme.spacing.xl,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: theme.spacing.xl,
  },
  footer: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: PADDING_BOTTOM + rt.insets.bottom,
  },
}))
