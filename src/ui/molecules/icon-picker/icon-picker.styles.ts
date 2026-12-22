import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/73-Category-edit.html: five columns 8 apart, each cell 48 high with an r-md
// corner, surface1 with a 1 px lineDefault edge; chosen: surfaceSelected with a 2 px brand edge. Icons 19 in
// textSecondary. The letter sits in a round 26 dp tile in the category's colours.
export const ICON_PICKER_COLUMNS = 5
export const ICON_PICKER_ICON_SIZE = 19

export const styles = StyleSheet.create((theme) => ({
  grid: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  cell: (selected: boolean, pressed: boolean) => ({
    flex: 1,
    minWidth: 0,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    borderWidth: selected ? 2 : 1,
    borderColor: selected ? theme.colors.brand : theme.colors.lineDefault,
    backgroundColor: pressed
      ? theme.colors.statePressedBg
      : selected
        ? theme.colors.surfaceSelected
        : theme.colors.surface1,
  }),
  empty: {
    flex: 1,
  },
  letter: {
    borderRadius: theme.radius.chip,
  },
}))
