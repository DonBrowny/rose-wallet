import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/07-Categories.html: tile and text 13 apart, 13 above and below, a 1 px
// lineSubtle rule under every row. The name is 13.5 and the amount 14 (body), the share and count 11 (meta),
// 6 below, 9 after the bar and at least 52 wide so that the bars of short and long shares end close together.
export const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.lineSubtle,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xs,
  },
  name: {
    flex: 1,
  },
  figures: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 6,
  },
  bar: {
    flex: 1,
  },
  share: {
    minWidth: 52,
    textAlign: 'right',
  },
}))
