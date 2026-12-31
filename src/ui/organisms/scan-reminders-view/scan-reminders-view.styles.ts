import { StyleSheet } from 'react-native-unistyles'

// From design-request/live/reminders.html (110 to 118), after Settings (12): the cards 20 from the sides and 14 under the
// bar. The notice 12 over the switch, "When" 24 under it and 8 over the choices, the time 8 under them, the note 14
// under all of it.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  notice: {
    marginBottom: theme.spacing.sm,
  },
  when: {
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.xs,
  },
  time: {
    marginTop: theme.spacing.xs,
  },
  note: {
    marginTop: 14,
  },
}))
