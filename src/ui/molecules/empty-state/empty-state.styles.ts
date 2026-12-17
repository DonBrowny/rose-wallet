import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/28-Home-error.html and 54-Past-imports-empty.html: a 56 dp neutral
// hero tile, the title in display type (22 and 23 drawn, so headingMd) 16 below it, the text (13.5 px
// drawn, so body) in textMuted 8 below that, at most 320 wide (290 on 28). The primary button is 48
// high and at least 200 wide (240 on 54), about 20 below the text. On 28 a small line in the mono font
// sits 14 under the button.
export const EMPTY_STATE_TEXT_MAX_WIDTH = 320
export const EMPTY_STATE_BUTTON_MIN_WIDTH = 200

export const styles = StyleSheet.create((theme) => ({
  panel: {
    alignItems: 'center',
  },
  title: {
    marginTop: theme.spacing.md,
  },
  text: {
    marginTop: theme.spacing.xs,
    maxWidth: EMPTY_STATE_TEXT_MAX_WIDTH,
  },
  action: {
    marginTop: theme.spacing.lg,
    minWidth: EMPTY_STATE_BUTTON_MIN_WIDTH,
  },
  footnote: {
    marginTop: 14,
  },
}))
