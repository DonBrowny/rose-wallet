import { PRESSED_OPACITY } from '@/ui/atoms/button/button.styles'
import { StyleSheet } from 'react-native-unistyles'

export const BIN_ICON_SIZE = 19

/** The ring of the one that is shown, and the room between it and the picture. */
export const RING_WIDTH = 2
export const RING_GAP = 2
const RING_REACH = RING_WIDTH + RING_GAP
/** Between two small pictures. */
export const STRIP_GAP = 12

// From screens 92 to 95: the table between two hairlines, and under it, 20 from the sides and 10 apart, the line, the
// small pictures, two lines of text and Share, 18 above the navigation bar.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  // Lines the bin's icon up with the edge of the screen's content, as AppBar does with Back.
  bin: {
    marginRight: -12,
  },
  table: {
    flex: 1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surfaceInset,
  },
  loading: {
    flex: 1,
    backgroundColor: theme.colors.skeleton,
  },
  failed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
  },
  retry: {
    alignSelf: 'center',
  },
  foot: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 18 + rt.insets.bottom,
  },
  // The pictures line up with the text, and a ring reaches out to the side.
  strip: {
    flexDirection: 'row',
    gap: STRIP_GAP - 2 * RING_REACH,
    marginHorizontal: -RING_REACH,
  },
  choice: (isShown: boolean, pressed: boolean) => ({
    padding: RING_GAP,
    borderWidth: RING_WIDTH,
    borderColor: isShown ? theme.colors.brand : 'transparent',
    borderRadius: theme.radius.sm + RING_REACH,
    opacity: pressed ? PRESSED_OPACITY : 1,
  }),
}))
