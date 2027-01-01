import { StyleSheet } from 'react-native-unistyles'

export const NOTICE_ICON_SIZE = 19

// From design-handoff/html/screens/27-Home-sms-off.html, the SMS access banner, whose shape this is.
export const styles = StyleSheet.create((theme) => ({
  notice: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    padding: 14,
  },
  content: {
    flex: 1,
  },
  text: {
    marginTop: theme.spacing.xxs,
  },
  // Side by side, and under each other only when they don't fit in one line.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
}))
