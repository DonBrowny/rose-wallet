import { StyleSheet } from 'react-native-unistyles'

// As the regular ExpenseRow: 13 between the parts and above and below, a hairline under the row. "Move to review" is 44
// high, so it takes the 10 above it from the amount and the space below from the row's edge.
export const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    gap: 13,
    paddingTop: 13,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.lineSubtle,
  },
  expense: (pressed: boolean) => ({
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
    minHeight: 44,
    paddingBottom: 13,
    opacity: pressed ? 0.6 : 1,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  detail: {
    marginTop: 3,
  },
  end: {
    alignItems: 'flex-end',
  },
  move: {
    alignSelf: 'flex-end',
    marginTop: -10,
  },
}))
