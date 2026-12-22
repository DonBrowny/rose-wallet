import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/52-Past-imports.html: the note 16 under the bar and 10 above the cards, which
// are 14 inside and 10 apart. In a card: the name and the account 8 apart on one line, the file (a 14 icon, 6 from
// its name) 6 under it, the period and the counts 3 apart, Undo import 12 under them.
export const FILE_ICON_SIZE = 14

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: 10,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  card: {
    padding: 14,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: theme.spacing.xs,
  },
  name: {
    flexShrink: 1,
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  fileName: {
    flexShrink: 1,
  },
  line: {
    marginTop: 3,
  },
  undo: {
    marginTop: theme.spacing.sm,
  },
  state: {
    paddingTop: 36,
    paddingHorizontal: theme.spacing.xxl,
  },
  error: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  loading: {
    gap: 10,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
