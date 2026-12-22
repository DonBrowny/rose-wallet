import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/11-Manual-entry.html: the label 10 above, chips 8 apart both ways. From
// 13-SMS-review.html, with small chips: 9 above, 6 apart.
// 67 keeps four chips above the field while a name is typed.
export const NAMING_CHIP_COUNT = 4
// Under a review card the search lists three close matches, so the first stays in reach above the keyboard.
export const SEARCH_RESULT_ROWS = 3

// From 67 and 68: the field, or the line after it, 10 under the chips; the container's gap gives 9 or 10 of it.
export const styles = StyleSheet.create((theme) => ({
  container: (size: 'm' | 's') => ({
    gap: size === 's' ? 9 : 10,
  }),
  chips: (size: 'm' | 's') => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: size === 's' ? 6 : theme.spacing.xs,
  }),
  after: {
    marginTop: 1,
  },
}))
