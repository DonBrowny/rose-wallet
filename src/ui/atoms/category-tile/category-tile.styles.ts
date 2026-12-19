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

export const styles = StyleSheet.create((theme) => ({
  /** `slot` null: the neutral tile of Other and Uncategorized. */
  tile: (slot: number | null, size: CategoryTileSize) => ({
    width: size,
    height: size,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.tile,
    // The neutral tile reuses existing tokens: surfaceInset under a textSubtle icon is 5.3:1 (Light),
    // 7.0:1 (Dark) and 6.2:1 (Extra dark). The screens draw no neutral category tile (#104).
    backgroundColor: slot == null ? theme.colors.surfaceInset : slotColors(theme, slot).tint,
  }),
  letter: (slot: number) => ({
    color: slotColors(theme, slot).icon,
  }),
}))

/** The icon colour of the neutral tile. See `tile`. */
export const NEUTRAL_ICON_COLOR = 'textSubtle' as const
