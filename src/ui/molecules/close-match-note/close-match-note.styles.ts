import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/67-SMS-review-new-typing.html: a surfaceInset well, 8 by 10, 8 between its
// parts. The button is 32 high, 10 at the sides, a brandEdge edge on surfaceSelected; it takes a 44 dp touch.
export const CLOSE_MATCH_ICON_SIZE = 14
export const CLOSE_MATCH_USE_ICON_SIZE = 13
const USE_HEIGHT = 32
export const CLOSE_MATCH_USE_HIT_SLOP = (44 - USE_HEIGHT) / 2

export const styles = StyleSheet.create((theme) => ({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceInset,
  },
  text: {
    flex: 1,
  },
  use: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    maxWidth: '60%',
    height: USE_HEIGHT,
    paddingHorizontal: 10,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderColor: theme.colors.brandEdge,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surfaceSelected,
  }),
  useLabel: {
    flexShrink: 1,
    color: theme.colors.brandOnSelected,
  },
}))
