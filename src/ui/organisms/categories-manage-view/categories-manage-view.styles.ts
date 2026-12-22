import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/72-Categories-manage.html: the intro 4 under the bar, the Home strip link 12 under
// it, padded 12 by 14 with its parts 12 apart (an 18 dp icon, a 14 dp chevron, both brandLink), each list's label 22
// above and 10 above its card, everything 20 from the sides and 28 of room at the end. "+ New" is padded 8 at the
// sides, given back at the bar's end.
export const MANAGE_LINK_ICON_SIZE = 18
export const MANAGE_LINK_CHEVRON_SIZE = 14

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  new: {
    paddingHorizontal: theme.spacing.xs,
    marginRight: -theme.spacing.xs,
  },
  content: {
    paddingBottom: 28 + rt.insets.bottom,
  },
  intro: {
    paddingTop: theme.spacing.xxs,
    paddingHorizontal: theme.spacing.lg,
  },
  link: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    marginHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.brandEdge,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surfaceSelected,
  }),
  linkText: {
    flex: 1,
    minWidth: 0,
  },
  linkSubtitle: {
    marginTop: 1,
  },
  label: {
    paddingTop: 22,
    paddingBottom: 10,
    paddingHorizontal: theme.spacing.lg,
  },
  card: {
    marginHorizontal: theme.spacing.lg,
  },
  none: {
    marginHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 14,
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
