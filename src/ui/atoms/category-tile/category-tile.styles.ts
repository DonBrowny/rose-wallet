import { slotColors } from '@/theme/expense-tokens'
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

export const styles = StyleSheet.create((theme) => ({
  tile: (slot: number, size: CategoryTileSize) => ({
    width: size,
    height: size,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.tile,
    backgroundColor: slotColors(theme, slot).tint,
  }),
}))
