import { StyleSheet } from 'react-native-unistyles'

// From the Atoms board: a 12 px icon in iconSubtle, 6 before an 11.5 px label in textSubtle (the
// meta token). The Home rows draw the icon at 11 beside the date; 12 here, as the ticket says.
export const SOURCE_MARK_ICON_SIZE = 12

export const styles = StyleSheet.create(() => ({
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  // A long label ends in an ellipsis instead of pushing out of a narrow row.
  label: {
    flexShrink: 1,
  },
}))
