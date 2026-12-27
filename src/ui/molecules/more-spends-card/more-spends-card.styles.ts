import { REVIEW_CARD_HEIGHT } from '@/ui/molecules/review-card/review-card.styles'
import { StyleSheet } from 'react-native-unistyles'

/** Where the card is: on the stack, or between the cards of the list. */
export type MoreSpendsPlace = 'stack' | 'list'

// The ReviewCard's frame and spacing in the stack, the ReviewListCard's in the list.
export const styles = StyleSheet.create((theme) => ({
  card: (place: MoreSpendsPlace) => ({
    ...(place === 'stack' ? { flexGrow: 1, minHeight: REVIEW_CARD_HEIGHT, borderRadius: theme.radius.lg } : {}),
    ...(place === 'list' ? { borderRadius: theme.radius.md } : {}),
    borderWidth: 1,
    borderColor: theme.colors.lineStrong,
    backgroundColor: theme.colors.surface2,
  }),
  content: (place: MoreSpendsPlace) =>
    place === 'stack'
      ? { gap: 14, paddingTop: 22, paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.lg }
      : { gap: theme.spacing.sm, paddingTop: 14, paddingHorizontal: 15 },
  what: (place: MoreSpendsPlace) => ({
    gap: place === 'stack' ? 14 : theme.spacing.sm,
  }),
  summary: {
    marginTop: theme.spacing.xxs,
  },
  rows: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  when: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: theme.spacing.xs,
    paddingTop: theme.spacing.sm,
    paddingHorizontal: 15,
    paddingBottom: 14,
  },
}))
