import { StyleSheet } from 'react-native-unistyles'

export const SMS_BANNER_ICON_SIZE = 19

// From design-handoff/html/screens/27-Home-sms-off.html.
export const styles = StyleSheet.create((theme) => ({
  banner: {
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
}))
