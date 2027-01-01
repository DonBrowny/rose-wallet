import { StyleSheet } from 'react-native-unistyles'

export type ReceiptThumbSize = 'card' | 'square' | 'strip'

/** 3 wide by 4 high (88). */
export const CARD_THUMB_RATIO = 3 / 4
/** 97 and 92. */
export const SQUARE_THUMB = { width: 56, height: 56 } as const
export const STRIP_THUMB = { width: 44, height: 58 } as const

/** The tag has the narrowest preview, 44 dp, for its room. TalkBack and the line under an opened PDF say it too. */
export const TAG_MAX_TEXT_SCALE = 1.1

const shape = (size: ReceiptThumbSize) =>
  size === 'card'
    ? ({ width: '100%', aspectRatio: CARD_THUMB_RATIO } as const)
    : size === 'square'
      ? SQUARE_THUMB
      : STRIP_THUMB

const ratioOf = (size: ReceiptThumbSize) =>
  size === 'card' ? CARD_THUMB_RATIO : size === 'square' ? 1 : STRIP_THUMB.width / STRIP_THUMB.height

// From screens 88, 92 and 97.
export const styles = StyleSheet.create((theme) => ({
  frame: (size: ReceiptThumbSize) => ({
    ...shape(size),
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.skeleton,
  }),
  // It fills the frame: a paper that is higher shows its top, a wider one its middle.
  image: (size: ReceiptThumbSize, ratio: number) => ({
    flexShrink: 0,
    aspectRatio: ratio,
    ...(ratio < ratioOf(size) ? { width: '100%' } : { height: '100%' }),
  }),
  edge: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    borderRadius: theme.radius.sm,
  },
  // Inverted, with an edge of the ground's colour: it shows on any paper. The mock's edge is outside the tag.
  tag: {
    position: 'absolute',
    left: 3,
    bottom: 3,
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: theme.colors.bgScreen,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.textPrimary,
  },
  tagText: {
    color: theme.colors.bgScreen,
  },
}))
