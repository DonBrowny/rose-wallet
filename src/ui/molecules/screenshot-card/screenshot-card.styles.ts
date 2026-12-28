import type { ImageBox } from '@/types/screenshot'
import { StyleSheet } from 'react-native-unistyles'

export const SCREENSHOT_ICON_SIZE = 14

/** The outline of a mark, and the room between it and the words. */
const MARK_WIDTH = 2
const MARK_GAP = 1

// From screens 76 to 82: SourceMessageCard's card (a dashed lineStrong edge on surfaceInset, 14 padding, the heading 9
// above and the line 10 below), with the part of the image in it. The screens round that part 8; the nearest radius is
// sm (6).
export const styles = StyleSheet.create((theme) => ({
  card: (pressed: boolean) => ({
    padding: 14,
    ...(pressed ? { backgroundColor: theme.colors.statePressedBg } : {}),
  }),
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 9,
  },
  heading: {
    flex: 1,
  },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  // As wide as the card, and as high as the crop is then.
  frame: (crop: ImageBox) => ({
    width: '100%',
    aspectRatio: crop.width / crop.height,
  }),
  // The image is cut at the frame. The marks are not: one at the edge keeps its whole outline.
  window: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.skeleton,
  },
  placed: {
    position: 'absolute',
  },
  // The screens draw 6 between the words and the outline. In a real image the next word is nearer than that ("To"), so
  // the outline keeps close to its own.
  mark: {
    position: 'absolute',
    top: -(MARK_WIDTH + MARK_GAP),
    right: -(MARK_WIDTH + MARK_GAP),
    bottom: -(MARK_WIDTH + MARK_GAP),
    left: -(MARK_WIDTH + MARK_GAP),
    borderWidth: MARK_WIDTH,
    borderColor: theme.colors.brand,
    borderRadius: theme.radius.sm,
  },
  footnote: {
    marginTop: 10,
  },
}))
