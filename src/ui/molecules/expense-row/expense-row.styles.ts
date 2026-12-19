import type { CategoryTileSize } from '@/ui/atoms/category-tile/category-tile.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * regular: the Recent list on Home (04), a 36 dp tile (the design draws 38) and 13 above and below.
 * compact: the day groups of All expenses (08), a 36 dp tile and 12 above and below.
 */
export type ExpenseRowDensity = 'regular' | 'compact'

export const EXPENSE_ROW_TILE: Record<ExpenseRowDensity, CategoryTileSize> = { regular: 36, compact: 36 }

const PADDING: Record<ExpenseRowDensity, number> = { regular: 13, compact: 12 }

// The smallest touch target, in dp. Both densities are taller than this.
export const EXPENSE_ROW_MIN_HEIGHT = 44

// From design-handoff/html/screens/04-Home.html and 08-All-expenses.html: tile, text and amount 13
// apart, a 1 px lineSubtle rule under every row (the last one too), no padding at the sides. The
// merchant is 14 (13.5 on 08), the amount 15 (14.5 on 08), both in the body font. The second line
// is the source mark, 3 below the merchant (2 on 08).
export const styles = StyleSheet.create((theme) => ({
  row: (density: ExpenseRowDensity, pressed: boolean, divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: EXPENSE_ROW_MIN_HEIGHT,
    paddingVertical: PADDING[density],
    borderBottomWidth: divider ? 1 : 0,
    borderBottomColor: theme.colors.lineSubtle,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  source: (density: ExpenseRowDensity) => ({
    marginTop: density === 'regular' ? 3 : 2,
  }),
  amount: {
    flexShrink: 0,
  },
}))
