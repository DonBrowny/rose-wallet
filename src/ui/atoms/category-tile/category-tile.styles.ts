import { slotColors } from '@/theme/expense-tokens'
import type { TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/**
 * The tile sizes, in dp (design-request/DESIGN-TODO.md items 13, 18 and 20). 36 is the category tile
 * everywhere a category shows in a list, picker, sheet or row. 46 is the large tile: the one tile at the
 * top of a detail screen (10, 58, 60, 61, 69-71, 73) and the SMS review card (13, drawn 42 there). 26 is
 * the small tile, only inside a form field (Edit expense's Category field, 59). 20 is round, only for the
 * letter inside a Chip (68).
 */
export type CategoryTileSize = 20 | 26 | 36 | 46

// The icon inside each tile size.
export const CATEGORY_TILE_ICON_SIZE: Record<CategoryTileSize, number> = {
  20: 12,
  26: 14,
  36: 17,
  46: 22,
}

// The letter of a category with no icon, in the display font at 500, in the same box as the icon:
// 12, 16 and 20 (letterSm, letter and headingSm).
export const CATEGORY_TILE_LETTER_VARIANT: Record<CategoryTileSize, TypeToken> = {
  20: 'letterSm',
  26: 'letterSm',
  36: 'letter',
  46: 'headingSm',
}

export const styles = StyleSheet.create((theme) => ({
  /** `slot` null: the neutral tile of Other and Uncategorized. */
  tile: (slot: number | null, size: CategoryTileSize) => ({
    width: size,
    height: size,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // The small tile takes radius.sm, the others the tile corner (DESIGN-TODO items 13 and 20).
    borderRadius: { 20: theme.radius.chip, 26: theme.radius.sm, 36: theme.radius.tile, 46: theme.radius.tile }[size],
    backgroundColor: slot == null ? theme.categoryNeutral.tint : slotColors(theme, slot).tint,
    // The neutral tile is an outline: no fill, a 1 dp border (design-request/RESPONSE-neutral-category-tile.md).
    // React Native counts the border inside width and height, so it is as big as a filled tile.
    borderWidth: slot == null ? 1 : 0,
    borderColor: theme.categoryNeutral.border,
  }),
  letter: (slot: number) => ({
    color: slotColors(theme, slot).icon,
  }),
}))
