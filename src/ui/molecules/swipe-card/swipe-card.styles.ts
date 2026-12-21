import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/13-SMS-review.html: ADD at the right, SKIP at the left, 16 from the corner.
export const styles = StyleSheet.create((theme) => ({
  stamp: (side: 'left' | 'right') => ({
    position: 'absolute',
    top: theme.spacing.md,
    [side]: theme.spacing.md,
  }),
}))
