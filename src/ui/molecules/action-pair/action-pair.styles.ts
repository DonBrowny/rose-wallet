import { StyleSheet } from 'react-native-unistyles'

// The screens set the two buttons of a sheet, a dialog and a footer 10 apart.
const BUTTON_GAP = 10

// How the two buttons share the row (user decision, 2026-12-18): each starts at its label's width and
// the two share what is left of the row equally. The screens split the row differently (06 draws
// 1.3 : 1, 17 1.35 : 1, 38, 40 and 41 half each), so no fixed share fits every pair of labels at
// 360 dp; this one gives a long label the room it needs. When the two labels together are wider than
// the row, both shrink and end in "…". Alone, the button fills the row.
export const FIT_GROW = 1
export const FIT_SHRINK = 1

export const styles = StyleSheet.create({
  row: (wraps: boolean) => ({
    flexDirection: 'row',
    flexWrap: wraps ? 'wrap' : 'nowrap',
    gap: BUTTON_GAP,
  }),
  button: {
    flexGrow: FIT_GROW,
    flexShrink: FIT_SHRINK,
    flexBasis: 'auto',
  },
})
