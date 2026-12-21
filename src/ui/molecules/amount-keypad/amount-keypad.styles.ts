import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/11-Manual-entry.html: three columns of keys, 4 apart.
export const styles = StyleSheet.create((theme) => ({
  keypad: {
    gap: theme.spacing.xxs,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xxs,
  },
}))
