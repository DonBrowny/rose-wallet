import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/02-Onboarding-budget.html: the step label 10 above the heading, the
// heading 8 above the text (at most 290 wide), the amount 34 below the text. Back and Continue 10 apart.
// "Skip for now" (decided on 21 Dec 2026) is not drawn: it sits over the buttons, in the middle.
const TEXT_MAX_WIDTH = 290

export const styles = StyleSheet.create((theme) => ({
  stepLabel: {
    marginBottom: 10,
  },
  heading: {
    marginBottom: theme.spacing.xs,
  },
  text: {
    maxWidth: TEXT_MAX_WIDTH,
  },
  input: {
    marginTop: 34,
  },
  skip: {
    alignSelf: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  continue: {
    flex: 1,
  },
}))
