import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/12-Settings.html: a card with 12 inside, the row of the icon and the words 2 more
// from its edges and 12 above the options, which are 8 apart. The icon is 18.
export const THEME_PICKER_ICON_SIZE = 18

/** With larger text than this, a name would break inside a word in one row of four: then two rows of two. */
const ONE_ROW_FONT_SCALE = 1.2

export const styles = StyleSheet.create((theme, rt) => ({
  card: {
    padding: theme.spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: 2,
    paddingHorizontal: 2,
    paddingBottom: theme.spacing.sm,
  },
  words: {
    flex: 1,
  },
  subtitle: {
    marginTop: 2,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  // Two of them and the space between them take more than 90 % of a row, so a third never fits.
  option: (twoRows: boolean) => ({
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: twoRows || rt.fontScale > ONE_ROW_FONT_SCALE ? '45%' : 0,
  }),
}))
