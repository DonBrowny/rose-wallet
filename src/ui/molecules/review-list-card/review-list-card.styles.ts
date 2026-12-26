import { StyleSheet } from 'react-native-unistyles'

export const CATEGORY_ICON_SIZE = 13
export const CATEGORY_CHEVRON_SIZE = 11

// From design-handoff/html/screens/14-SMS-review-list.html. The tile is 36 with the tile corner, as in every list.
export const styles = StyleSheet.create((theme) => ({
  card: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineStrong,
    backgroundColor: theme.colors.surface2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: 14,
    paddingHorizontal: 15,
  },
  name: {
    flex: 1,
  },
  title: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  merchant: {
    flex: 1,
  },
  detail: {
    marginTop: 2,
  },
  message: {
    marginTop: theme.spacing.sm,
    marginHorizontal: 15,
  },
  question: {
    marginTop: theme.spacing.sm,
    marginHorizontal: 15,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingTop: theme.spacing.xs,
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  category: (pressed: boolean) => ({
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 44,
    opacity: pressed ? 0.6 : 1,
  }),
  categoryName: {
    flexShrink: 1,
  },
}))
