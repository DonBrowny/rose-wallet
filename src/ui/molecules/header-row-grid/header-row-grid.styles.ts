import { StyleSheet } from 'react-native-unistyles'

export const ROW_HEIGHT = 44
export const CHECK_SIZE = 14
export const COLUMNS_ICON_SIZE = 13

// From design-handoff/html/screens/40-Import-tb-header.html and 41: a surface1 card with a lineDefault edge, radius
// md. Rows 44 high under lineSubtle hairlines; a fixed 40 dp row-number column (11 px, textSubtle) with a lineSubtle
// edge; cells padded 10 a side, 12 px textSecondary. A row that looks like a header: a 1.5 dp dashed brandEdge
// outline 3 inside the row. The chosen row: surfaceSelected, a 2 dp brand outline, a 14 dp check for its number and
// its cells semibold in brandOnSelected. Above the grid, 8 apart in 11.5 px textSubtle: a 22 by 14 dashed swatch,
// "Looks like a header", and the column count at the end.
export const styles = StyleSheet.create((theme) => ({
  wrapper: {
    gap: 14,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  swatch: {
    width: 22,
    height: 14,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.colors.brandEdge,
  },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xxs,
    marginLeft: 'auto',
  },
  grid: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surface1,
    overflow: 'hidden',
  },
  body: {
    flexDirection: 'row',
  },
  numbers: {
    width: 40,
    borderRightWidth: 1,
    borderRightColor: theme.colors.lineSubtle,
  },
  numberCell: (divided: boolean, selected: boolean) => ({
    height: ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: divided ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: selected ? theme.colors.surfaceSelected : theme.colors.surface1,
  }),
  row: (divided: boolean, selected: boolean) => ({
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: divided ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: selected ? theme.colors.surfaceSelected : 'transparent',
  }),
  cell: (width: number) => ({
    width,
    paddingHorizontal: 10,
  }),
  selectedText: {
    color: theme.colors.brandOnSelected,
  },
  candidate: (rowIndex: number) => ({
    position: 'absolute',
    top: rowIndex * ROW_HEIGHT + 3,
    left: 3,
    right: 3,
    height: ROW_HEIGHT - 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.colors.brandEdge,
  }),
  selected: (rowIndex: number) => ({
    position: 'absolute',
    top: rowIndex * ROW_HEIGHT,
    left: 0,
    right: 0,
    height: ROW_HEIGHT,
    borderWidth: 2,
    borderColor: theme.colors.brand,
  }),
}))
