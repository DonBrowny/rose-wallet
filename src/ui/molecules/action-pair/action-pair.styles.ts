import { StyleSheet } from 'react-native-unistyles'

// The screens set the two buttons of a sheet, a dialog and a footer 10 apart.
const BUTTON_GAP = 10

// How the row is shared. `weighted`: the action takes 1.3 of the row for the secondary's 1, as screen 06
// draws it, so a longer action label ("Move to Groceries") fits beside Cancel on a 360 dp phone (user
// decision, 2026-12-18; 17 and 18 draw 1.35, close enough). `even`: half each, for a long secondary
// label such as "Choose another file" (screens 40 and 41) and as screen 60 and the board draw it.
export type ActionPairSplit = 'weighted' | 'even'

export const PRIMARY_SHARE: Record<ActionPairSplit, number> = { weighted: 1.3, even: 1 }
export const SECONDARY_SHARE = 1

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: BUTTON_GAP,
  },
  primary: (split: ActionPairSplit) => ({
    flex: PRIMARY_SHARE[split],
  }),
  secondary: {
    flex: SECONDARY_SHARE,
  },
})
