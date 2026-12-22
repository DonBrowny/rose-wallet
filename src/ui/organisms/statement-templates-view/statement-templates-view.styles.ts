import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/49-Statement-templates.html: the note and New template 16 under the bar, 12
// apart; each section label 22 above its cards (10 below, 6 above the Built in note); cards 14 inside, 10 apart.
// Built-in rows are 56 high, 12 above and below, 14 at the sides, a 16 icon 12 from the text.
export const ROW_ICON_SIZE = 16
export const COPY_ICON_SIZE = 12
export const ROW_MIN_HEIGHT = 56

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  intro: {
    gap: theme.spacing.sm,
  },
  label: {
    marginTop: 22,
    marginBottom: 10,
  },
  builtInLabel: {
    marginTop: 22,
    marginBottom: 6,
  },
  builtInNote: {
    marginBottom: 10,
  },
  cards: {
    gap: 10,
  },
  card: {
    padding: 14,
  },
  subtitle: {
    marginTop: 2,
  },
  copyOf: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  copyOfText: {
    flexShrink: 1,
  },
  buttons: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  button: {
    flex: 1,
  },
  row: (pressed: boolean, divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: ROW_MIN_HEIGHT,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 14,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
    borderTopWidth: divider ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
  }),
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  // Short fixed words: they keep their width, and the name wraps if it has to.
  rowEnd: {
    flexShrink: 0,
  },
  none: {
    paddingVertical: theme.spacing.xxs,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  loading: {
    gap: 10,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
}))
