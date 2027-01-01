import { StyleSheet } from 'react-native-unistyles'

export const TIP_ICON_SIZE = 18

// From screens 85 and 87: 16 under the options, its icon 12 before the text.
export const styles = StyleSheet.create((theme) => ({
  tip: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    paddingTop: 2,
    paddingHorizontal: 2,
  },
  text: {
    flex: 1,
  },
}))
