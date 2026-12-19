import { slotColors } from '@/theme/expense-tokens'
import type { TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/**
 * The tile sizes the screens draw, in dp. 34 and 36 in lists and pickers, 38 in expense rows, 42 on
 * the SMS review card, 46 on expense detail.
 */
export type CategoryTileSize = 34 | 36 | 38 | 42 | 46

// The icon inside each tile size, from design-handoff/html/screens: 17 in the tiles up to 38 (the
// second design round draws 17 in 34 and 36 as well), 19 in 42, 21 in 46.
export const CATEGORY_TILE_ICON_SIZE: Record<CategoryTileSize, number> = {
  34: 17,
  36: 17,
  38: 17,
  42: 19,
  46: 21,
}

// The letter of a category with no icon. 72-Categories-manage draws it 16 in the 34 dp tile, in the
// display font at 600. No screen draws a letter in the larger tiles; they take the next display token
// up, so the letter keeps about the same share of the tile.
export const CATEGORY_TILE_LETTER_VARIANT: Record<CategoryTileSize, TypeToken> = {
  34: 'letter',
  36: 'letter',
  38: 'letter',
  42: 'headingSm',
  46: 'headingSm',
}

// The corner of each tile size. The screens round the list and picker tiles (34, 36) with r-tile and the
// expense tiles (38 on Home and its sheets, 42 on SMS review, 46 on expense detail) with r-md. The
// themes give both 12 except Light, where r-md is 10.
export const CATEGORY_TILE_RADIUS: Record<CategoryTileSize, 'tile' | 'md'> = {
  34: 'tile',
  36: 'tile',
  38: 'md',
  42: 'md',
  46: 'md',
}

export const styles = StyleSheet.create((theme) => ({
  /** `slot` null: the neutral tile of Other and Uncategorized. */
  tile: (slot: number | null, size: CategoryTileSize) => ({
    width: size,
    height: size,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius[CATEGORY_TILE_RADIUS[size]],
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
