import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/11-Manual-entry.html: the label 10 above, chips 8 apart both ways.
export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
}))
