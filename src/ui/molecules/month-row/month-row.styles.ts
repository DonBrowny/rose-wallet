import { StyleSheet } from 'react-native-unistyles'

export const MONTH_ROW_CHEVRON_SIZE = 14

// From design-handoff/html/screens/09-History.html: 14 above and below, 13 between the parts, a 1 px lineSubtle
// rule under every row. The month is 14.5 and the total 15 (title), the small text 10.5 to 11.5 (meta), 3 below.
export const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.lineSubtle,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  // A large change goes below the month when the two don't fit side by side.
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: theme.spacing.xs,
  },
  total: {
    alignItems: 'flex-end',
  },
  small: {
    marginTop: 3,
  },
}))
