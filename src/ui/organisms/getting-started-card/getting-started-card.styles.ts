import { StyleSheet } from 'react-native-unistyles'

/** 65 draws All done's check in a box of 26. */
export const DONE_MARK_SIZE = 26

// From design-handoff/html/screens/62-Home-getting-started.html and 65-Home-getting-started-done.html: a card with a
// brandEdge border, padded 14 and 4 at the foot.
export const styles = StyleSheet.create((theme) => ({
  card: {
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: theme.spacing.xxs,
    borderColor: theme.colors.brandEdge,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  text: {
    marginTop: 3,
    marginBottom: 6,
  },
  foot: {
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
  },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  doneText: {
    flex: 1,
    minWidth: 0,
  },
  doneLine: {
    marginTop: 2,
  },
  close: {
    alignSelf: 'center',
  },
}))
