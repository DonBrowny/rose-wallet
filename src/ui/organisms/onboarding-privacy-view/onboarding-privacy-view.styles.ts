import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/01-Main.html: the tile 26 above the heading, the heading 14 above the
// text (at most 300 wide there; 320 here, or the receipts in it would need one more line, and the last promise would go
// below the fold on a phone 780 dp high), the promises 26 below it and 12 apart, each a 17 dp icon 11 from its line and 2
// lower than it.
export const PROMISE_ICON_SIZE = 17
const TEXT_MAX_WIDTH = 320

export const styles = StyleSheet.create((theme) => ({
  tile: {
    marginBottom: 26,
  },
  heading: {
    marginBottom: 14,
  },
  text: {
    maxWidth: TEXT_MAX_WIDTH,
  },
  promises: {
    marginTop: 26,
    gap: theme.spacing.sm,
  },
  promise: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  promiseIcon: {
    marginTop: 2,
  },
  promiseText: {
    flex: 1,
  },
}))
