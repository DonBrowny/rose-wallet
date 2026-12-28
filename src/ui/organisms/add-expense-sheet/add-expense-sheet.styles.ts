import { StyleSheet } from 'react-native-unistyles'

export const TIP_ICON_SIZE = 18

// The tip is from screen 85: 16 under the options, its icon 12 before the text.
export const styles = StyleSheet.create((theme) => ({
  options: {
    gap: theme.spacing.xs,
  },
  tip: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    paddingTop: 2,
    paddingHorizontal: 2,
  },
  tipText: {
    flex: 1,
  },
}))
