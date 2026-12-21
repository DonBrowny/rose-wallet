import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/11-Manual-entry.html: the label 10 above, chips 8 apart both ways. From
// 13-SMS-review.html, with small chips: 9 above, 6 apart.
export const styles = StyleSheet.create((theme) => ({
  container: (size: 'm' | 's') => ({
    gap: size === 's' ? 9 : 10,
  }),
  chips: (size: 'm' | 's') => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: size === 's' ? 6 : theme.spacing.xs,
  }),
}))
