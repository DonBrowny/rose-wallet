import { StyleSheet } from 'react-native-unistyles'

export const SENDER_ICON_SIZE = 16

// From design-handoff/html/screens/18-Format-derived.html.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  // A long sender's name ends before the pill, not against it.
  status: {
    marginLeft: theme.spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  sender: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
  },
  senderName: {
    flex: 1,
  },
  label: {
    marginTop: theme.spacing.lg,
    marginBottom: 9,
  },
  template: {
    padding: 13,
  },
  note: {
    marginTop: 9,
  },
  messagesLabel: {
    marginTop: 22,
    marginBottom: 10,
  },
  messages: {
    gap: 10,
  },
  state: {
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
  loading: {
    gap: theme.spacing.lg,
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
  },
}))
