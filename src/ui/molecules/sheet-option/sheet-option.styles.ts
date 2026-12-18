import { StyleSheet } from 'react-native-unistyles'

// Sizes from screen 05 (the add expense sheet).
const MIN_HEIGHT = 56
const PADDING = 14
const GAP = 13
const TILE_SIZE = 36
export const SHEET_OPTION_ICON_SIZE = 18
export const SHEET_OPTION_CHEVRON_SIZE = 15

export const styles = StyleSheet.create((theme) => ({
  // Screen 05 draws the edge in lineStrong; the Molecules board draws lineDefault. The screen wins.
  row: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    padding: PADDING,
    minHeight: MIN_HEIGHT,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineStrong,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surface1,
  }),
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: theme.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceSelected,
  },
  text: {
    flex: 1,
  },
  description: {
    marginTop: 2,
  },
}))
