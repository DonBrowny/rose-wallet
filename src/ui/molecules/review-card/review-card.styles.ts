import { StyleSheet } from 'react-native-unistyles'

export const HINT_ICON_SIZE = 14
/** The height drawn. A long message makes the card higher. */
export const REVIEW_CARD_HEIGHT = 326

// From design-handoff/html/screens/13-SMS-review.html. The tile is drawn 42: 46, as every large tile (src/ui/README.md).
export const styles = StyleSheet.create((theme) => ({
  card: {
    flexGrow: 1,
    minHeight: REVIEW_CARD_HEIGHT,
    justifyContent: 'space-between',
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.lineStrong,
    backgroundColor: theme.colors.surface2,
  },
  content: {
    gap: 14,
    paddingTop: 22,
    paddingHorizontal: theme.spacing.lg,
  },
  spend: {
    gap: 14,
  },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  categoryName: {
    flex: 1,
  },
  merchant: {
    marginTop: theme.spacing.xxs,
  },
  detail: {
    marginTop: 3,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  hintText: {
    flexShrink: 1,
  },
}))
