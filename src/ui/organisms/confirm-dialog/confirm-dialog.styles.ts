import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

// Sizes from screens 51, 53, 56 and 61: a card padded 22 20 18, a 40 dp icon tile 14 above the
// title, the text 8 under the title, the buttons 20 under the text.
const PADDING_TOP = 22
const PADDING_BOTTOM = 18
const TILE_SIZE = 40
export const DIALOG_ICON_SIZE = 20
const TILE_GAP = 14
const TEXT_GAP = 8
const ACTIONS_GAP = 20
const TEXT_BLEED = 8
const SCROLL_BAR_ROOM = 12

/** The tile's icon: dangerIcon for a destructive action, brandLink otherwise. */
export function dialogIconColor(destructive: boolean): ColorToken {
  return destructive ? 'dangerIcon' : 'brandLink'
}

export const styles = StyleSheet.create((theme) => ({
  // elevation.dialog: a soft shadow in Light; a lineDefault border (and in Dark a shadow) in the dark themes.
  card: {
    flexShrink: 1,
    paddingTop: PADDING_TOP,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: PADDING_BOTTOM,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface2,
    ...theme.elevation.dialog,
  },
  // As high as its content, and less when the screen has no room. It reaches into the card's padding: above, or the
  // title's tallest letters would be cut at its edge, and at the end, where its scroll bar keeps clear of the text.
  text: {
    flexGrow: 0,
    flexShrink: 1,
    marginTop: -TEXT_BLEED,
    marginRight: -SCROLL_BAR_ROOM,
  },
  textContent: {
    paddingTop: TEXT_BLEED,
    paddingRight: SCROLL_BAR_ROOM,
  },
  tile: (destructive: boolean) => ({
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: theme.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: TILE_GAP,
    backgroundColor: destructive ? theme.colors.dangerFill : theme.colors.surfaceSelected,
  }),
  message: {
    marginTop: TEXT_GAP,
  },
  actions: {
    marginTop: ACTIONS_GAP,
  },
}))
