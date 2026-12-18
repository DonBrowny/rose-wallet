import { StyleSheet } from 'react-native-unistyles'

// The screens set the two buttons of a sheet, a dialog and a footer 10 apart.
const BUTTON_GAP = 10

// Screen 06 gives the action 1.3 of the row for Cancel's 1, so a longer action label ("Move to
// Groceries") fits beside Cancel on a 360 dp phone. User decision, 2026-12-18: every pair takes this
// split. Screen 60 and the board draw an even split; 17 and 18 draw 1.35.
export const PRIMARY_SHARE = 1.3
export const SECONDARY_SHARE = 1

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: BUTTON_GAP,
  },
  primary: {
    flex: PRIMARY_SHARE,
  },
  secondary: {
    flex: SECONDARY_SHARE,
  },
})
