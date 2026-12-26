import { StyleSheet } from 'react-native-unistyles'

// The parts of Edit category: the card at the top, padded 14 with its parts 14 apart, 16 under the bar and 20 from the
// sides. The sections are 24 apart, each heading 10 above its card, as in Settings.
export const REMOVE_ICON_SIZE = 16

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  rename: {
    paddingHorizontal: theme.spacing.xs,
    marginRight: -theme.spacing.xs,
  },
  content: {
    gap: theme.spacing.xl,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  headerDetail: {
    marginTop: 2,
  },
  section: {
    gap: 10,
  },
  name: (divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 48,
    paddingLeft: 14,
    paddingRight: 2,
    paddingVertical: 2,
    borderTopWidth: divider ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
  }),
  nameText: {
    flex: 1,
    minWidth: 0,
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
