import { slotColors } from '@/theme/expense-tokens'
import type { TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/**
 * The tile sizes, in dp. 36 is the category tile everywhere a category shows in a list, picker, sheet or
 * row (design-request/DESIGN-TODO.md item 13). 38 is the Recent list on Home only.
 */
export type CategoryTileSize = 36 | 38

// The icon inside each tile size: 17 in both (DESIGN-TODO item 13).
export const CATEGORY_TILE_ICON_SIZE: Record<CategoryTileSize, number> = {
  36: 17,
  38: 17,
}

// The letter of a category with no icon, in the display font at 600, in the same box as the icon.
export const CATEGORY_TILE_LETTER_VARIANT: Record<CategoryTileSize, TypeToken> = {
  36: 'letter',
  38: 'letter',
}

export const styles = StyleSheet.create((theme) => ({
  /** `slot` null: the neutral tile of Other and Uncategorized. */
  tile: (slot: number | null, size: CategoryTileSize) => ({
    width: size,
    height: size,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // Every size takes the tile corner (DESIGN-TODO item 13).
    borderRadius: theme.radius.tile,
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
