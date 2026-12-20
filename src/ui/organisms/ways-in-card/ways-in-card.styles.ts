import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/23-Home-empty.html.
export const styles = StyleSheet.create((theme) => ({
  card: {
    paddingTop: 18,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: 6,
  },
  text: {
    marginTop: 6,
    marginBottom: theme.spacing.xs,
  },
  // The card's padding is the row's.
  row: {
    paddingHorizontal: 0,
  },
}))
