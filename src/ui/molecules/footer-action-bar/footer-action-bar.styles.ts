import { StyleSheet } from 'react-native-unistyles'

// Sizes from screen 47 and the Molecules board: padding 12 20 16, a lineSubtle hairline above, on
// bgScreen. Content above the buttons sits 10 from them.
const PADDING_TOP = 12
const PADDING_BOTTOM = 16
const GAP = 10

export const styles = StyleSheet.create((theme, rt) => ({
  bar: {
    gap: GAP,
    paddingTop: PADDING_TOP,
    paddingHorizontal: theme.spacing.lg,
    // The bar is the last thing on the screen, so it keeps its buttons clear of the navigation bar.
    paddingBottom: PADDING_BOTTOM + rt.insets.bottom,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: theme.colors.bgScreen,
  },
}))
