import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/35-Import-duplicates.html and 36: two sides 12 apart with a lineSubtle rule: the
// label (10.5 px, so label) in textSubtle, the merchant 13.5 px at 500 (body) 6 below, the amount 19 px in display
// type (headingSm) 3 below, the date 11.5 px (meta) 2 below, the source mark 6 below.
export const styles = StyleSheet.create((theme) => ({
  sides: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm,
  },
  side: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  rule: {
    width: 1,
    backgroundColor: theme.colors.lineSubtle,
  },
  merchant: {
    alignSelf: 'stretch',
    marginTop: 6,
  },
  amount: {
    marginTop: 3,
  },
  date: {
    marginTop: 2,
  },
  source: {
    marginTop: 6,
  },
}))
