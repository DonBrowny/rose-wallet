import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/71-Expense-recategorise-search.html: the results card 10 under the field; rows at
// least 52 high, padded 9 by 12, the parts 12 apart, a hairline between rows; the heading padded 8 12 2; the subtitle
// 2 under the name. The "Create" tile has a 1.5 dashed brandEdge edge with the plus in brandLink. The markup draws 30
// tiles; DESIGN-TODO item 13 makes every row's tile 36.
export const CATEGORY_SEARCH_ICON_SIZE = 17
const DASHED_EDGE = 1.5
const TILE_SIZE = 36

export const styles = StyleSheet.create((theme) => ({
  results: {
    marginTop: 10,
  },
  heading: (divider: boolean) => ({
    paddingTop: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: 2,
    borderTopWidth: divider ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
  }),
  row: (pressed: boolean, divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 52,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.sm,
    borderTopWidth: divider ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  newTile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: DASHED_EDGE,
    borderStyle: 'dashed',
    borderColor: theme.colors.brandEdge,
    borderRadius: theme.radius.tile,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  subtitle: {
    marginTop: 2,
  },
  createLabel: {
    color: theme.colors.brandLink,
  },
  empty: {
    paddingVertical: 14,
    paddingHorizontal: theme.spacing.sm,
  },
  // The 44 dp Clear button inside the field's 14 dp padding: its icon ends where the padding does.
  clear: {
    marginRight: -13,
  },
}))
