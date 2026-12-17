import { StyleSheet } from 'react-native-unistyles'

// Sizes from the off switch on 60-Expense-recategorise: a 44 × 26 track with an 18 thumb, 4 from the
// edge. The Atoms board draws a 20 thumb, and 06-Home-budget-sheet a 42 × 24 track; one size is used.
export const TRACK_WIDTH = 44
export const TRACK_HEIGHT = 26
const THUMB_SIZE = 18
const BORDER_WIDTH = 1.5
// The thumb sits 4 from the outer edge: the border plus this padding.
const THUMB_INSET = 4 - BORDER_WIDTH

// The track is 26 high; the touch target is 44.
export const TOGGLE_HIT_SLOP = { top: 9, bottom: 9, left: 0, right: 0 }

export const styles = StyleSheet.create((theme) => ({
  track: (on: boolean, disabled: boolean) => {
    const colors = disabled
      ? { backgroundColor: theme.colors.actionDisabledBg, borderColor: theme.colors.lineDefault }
      : on
        ? { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand }
        : { backgroundColor: theme.colors.surfaceInset, borderColor: theme.colors.lineStrong }

    return {
      ...colors,
      width: TRACK_WIDTH,
      height: TRACK_HEIGHT,
      borderWidth: BORDER_WIDTH,
      borderRadius: theme.radius.chip,
      paddingHorizontal: THUMB_INSET,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: on ? 'flex-end' : 'flex-start',
    }
  },
  thumb: (on: boolean, disabled: boolean) => ({
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: theme.radius.chip,
    backgroundColor: disabled ? theme.colors.actionDisabledFg : on ? theme.colors.bgScreen : theme.colors.iconSubtle,
  }),
}))
