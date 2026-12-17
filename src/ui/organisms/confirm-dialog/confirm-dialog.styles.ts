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

/** The tile's icon: dangerIcon for a destructive action, brandLink otherwise. */
export function dialogIconColor(destructive: boolean): ColorToken {
  return destructive ? 'dangerIcon' : 'brandLink'
}

export const styles = StyleSheet.create((theme) => ({
  // The screens draw a soft shadow under the card (0 20px 50px rgba(0,0,0,.28)). There is no
  // elevation token for it, so the card has none; the scrim sets it apart.
  card: {
    paddingTop: PADDING_TOP,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: PADDING_BOTTOM,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface2,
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
