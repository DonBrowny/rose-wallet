import { StyleSheet } from 'react-native-unistyles'

/** Wider than any amount, at any text size, so nothing in it is ever squeezed. */
const ENDLESS = 4000

export const styles = StyleSheet.create(() => ({
  // Out of the layout and out of sight: whatever it holds, nothing around it moves.
  ruler: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: ENDLESS,
    flexDirection: 'row',
    opacity: 0,
  },
}))
