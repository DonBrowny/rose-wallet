import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/57-Categories-edit.html: parts 14 apart, 16 below the bar and 20 from the sides.
// The count is a pill padded 4 by 10 (8 on the icon's side) with a 12 dp check 5 before its text, in positive
// colours when four are chosen. Three columns 8 apart; each option at least 76 high. Cancel and Save in a footer
// bar.
export const HOME_STRIP_COLUMNS = 3
export const HOME_STRIP_COUNT_ICON_SIZE = 12
const OPTION_MIN_HEIGHT = 76

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: 14,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  // Not full yet: a neutral pill, as a Badge draws it.
  count: (full: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: theme.spacing.xxs,
    paddingLeft: full ? theme.spacing.xs : 10,
    paddingRight: 10,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderColor: full ? theme.colors.positiveEdge : theme.colors.lineStrong,
    backgroundColor: full ? theme.colors.positiveFill : undefined,
  }),
  countLabel: (full: boolean) => ({
    color: full ? theme.colors.positiveText : theme.colors.textSecondary,
  }),
  hint: {
    flexShrink: 1,
  },
  grid: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  cell: {
    flex: 1,
    minWidth: 0,
  },
  option: {
    flexGrow: 1,
    minHeight: OPTION_MIN_HEIGHT,
  },
  loading: {
    flex: 1,
  },
  state: {
    flex: 1,
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
}))
