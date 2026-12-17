import { StyleSheet } from 'react-native-unistyles'

// The screens set the two buttons of a sheet, a dialog and a footer 10 apart, each taking half the row.
const BUTTON_GAP = 10

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: BUTTON_GAP,
  },
  button: {
    flex: 1,
  },
})
