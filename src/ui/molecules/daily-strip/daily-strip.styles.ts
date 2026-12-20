import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/04-Home.html.
export const styles = StyleSheet.create((theme) => ({
  strip: {
    flexDirection: 'row',
  },
  // Equal cells with 12 at the sides (the markup has 1.15 to 1, and 15): at 393 dp both notes fit beside a four-digit amount.
  cell: {
    flex: 1,
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  // The note drops under a long amount instead of being cut.
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    columnGap: 8,
    rowGap: 4,
  },
  safe: {
    color: theme.colors.brandOnSelected,
  },
}))
