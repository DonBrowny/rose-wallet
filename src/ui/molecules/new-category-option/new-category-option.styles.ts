import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/69-Expense-recategorise-new.html: a 1.5 px dashed lineStrong edge, no fill, the
// plus 18 dp in brandLink where a tile would be, "New" at 600. Laid out as CategoryOption, so the cell keeps the
// grid's height: 13 above, 11 below, a 36 tile (DESIGN-TODO item 13), 7 to the label, at least 72 high.
export const NEW_CATEGORY_OPTION_ICON_SIZE = 18
const EDGE = 1.5
const TILE_SIZE = 36

export const styles = StyleSheet.create((theme) => ({
  option: (pressed: boolean) => ({
    alignItems: 'center',
    gap: 7,
    minHeight: 72,
    paddingTop: 13 - EDGE,
    paddingBottom: 11 - EDGE,
    paddingHorizontal: 5 - EDGE,
    borderWidth: EDGE,
    borderStyle: 'dashed',
    borderColor: theme.colors.lineStrong,
    borderRadius: theme.radius.md,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: theme.colors.brandLink,
  },
}))
