import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/12-Settings.html: a card with 12 inside, the row of the icon and the words 2 more
// from its edges and 12 above the three options, which are 8 apart. The icon is 18.
export const THEME_PICKER_ICON_SIZE = 18

export const styles = StyleSheet.create((theme) => ({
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
    gap: theme.spacing.xs,
  },
  option: {
    flex: 1,
  },
}))
