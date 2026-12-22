import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/03-Onboarding-categories.html: the step label 10 above the heading, the
// heading 8 above the text (at most 300 wide), the chips 26 below it, 9 apart across and down, and the line
// under them 14 below. Back and Start tracking 10 apart.
const TEXT_MAX_WIDTH = 300
const CHIP_GAP = 9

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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CHIP_GAP,
    marginTop: 26,
  },
  note: {
    marginTop: 14,
  },
  naming: {
    marginTop: theme.spacing.sm,
  },
  problem: {
    marginTop: 26,
    alignItems: 'flex-start',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  finish: {
    flex: 1,
  },
}))
