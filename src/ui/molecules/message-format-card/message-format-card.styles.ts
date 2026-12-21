import type { PillStatus } from '@/ui/atoms/status-pill/status-pill.styles'
import { StyleSheet } from 'react-native-unistyles'

export const FORMAT_ICON_SIZE = 16
export const COUNT_ICON_SIZE = 13

// From design-handoff/html/screens/16-Message-formats.html. A format that needs review has the stronger edge.
// The tile is drawn 34 with an md corner: 36 and the tile corner, as every tile in a list (src/ui/README.md).
export const styles = StyleSheet.create((theme) => ({
  card: (status: PillStatus, pressed: boolean) => ({
    borderColor: status === 'needsReview' ? theme.colors.lineStrong : theme.colors.lineDefault,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surface1,
  }),
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: 14,
    paddingHorizontal: 15,
  },
  tile: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.tile,
    backgroundColor: theme.colors.surface2,
  },
  title: {
    flex: 1,
  },
  message: {
    marginTop: theme.spacing.sm,
    marginHorizontal: 15,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingTop: 11,
    paddingHorizontal: 15,
    paddingBottom: 14,
  },
  count: {
    flexShrink: 1,
  },
}))
