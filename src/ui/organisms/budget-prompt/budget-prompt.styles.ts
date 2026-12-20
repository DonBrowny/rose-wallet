import { StyleSheet } from 'react-native-unistyles'

export const PROMPT_ICON_SIZE = 19

// From design-handoff/html/screens/24-Home-no-budget.html.
export const styles = StyleSheet.create((theme) => ({
  month: {
    alignItems: 'center',
    paddingTop: 22,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
    marginTop: theme.spacing.xs,
  },
  figures: {
    marginTop: 6,
  },
  card: {
    marginTop: theme.spacing.lg,
    padding: theme.spacing.md,
  },
  prompt: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 38,
    height: 38,
    borderRadius: theme.radius.tile,
    backgroundColor: theme.colors.surfaceSelected,
  },
  promptText: {
    flex: 1,
  },
  text: {
    marginTop: theme.spacing.xxs,
  },
  action: {
    marginTop: 14,
  },
}))
