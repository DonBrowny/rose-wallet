import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/60-Expense-recategorise.html: a surface1 tile with a 1 px lineDefault
// edge, 12 above, 10 below and 4 at the sides, at least 72 high, the category tile 7 above its name.
// Selected: surfaceSelected with a 2 px brand edge, and an 18 dp brand check in the corner, 6 in. The
// padding gives up the extra pixel of the thicker edge, so nothing moves when it is chosen. The markup
// draws a 34 tile; DESIGN-TODO item 13 makes every category tile in a picker 36.
const MIN_HEIGHT = 72
const CHECK_SIZE = 18
export const CATEGORY_OPTION_CHECK_ICON_SIZE = 11
// 57-Categories-edit fades the options that cannot be chosen while four are.
const DIMMED_OPACITY = 0.55

function edge(selected: boolean) {
  const width = selected ? 2 : 1
  return { borderWidth: width, paddingTop: 13 - width, paddingBottom: 11 - width, paddingHorizontal: 5 - width }
}

export const styles = StyleSheet.create((theme) => ({
  option: (selected: boolean, pressed: boolean, dimmed: boolean) => ({
    ...edge(selected),
    opacity: dimmed ? DIMMED_OPACITY : 1,
    alignItems: 'center',
    gap: 7,
    minHeight: MIN_HEIGHT,
    borderRadius: theme.radius.md,
    borderColor: selected ? theme.colors.brand : theme.colors.lineDefault,
    backgroundColor: pressed
      ? theme.colors.statePressedBg
      : selected
        ? theme.colors.surfaceSelected
        : theme.colors.surface1,
  }),
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: CHECK_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.brand,
  },
}))
