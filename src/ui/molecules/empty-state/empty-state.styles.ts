import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/28-Home-error.html and 54-Past-imports-empty.html: a 56 dp neutral
// hero tile, the title in display type (22 and 23 drawn, so headingMd) 16 below it, the text (13.5 px
// drawn, so body) in textMuted 8 below that. The primary button is 48 high, about 20 below the text. On
// 28 a small line in the mono font sits 14 under the button.
// The two screens disagree on widths (text 290 / 320, button 200 / 240). The design's rule, to which
// both screens are being fixed: the text is at most 300 wide; the button is as wide as its label, at
// least 200, centred.
export const EMPTY_STATE_TEXT_MAX_WIDTH = 300
export const EMPTY_STATE_BUTTON_MIN_WIDTH = 200

// The texts take the panel's width (the text up to 300) and centre their lines, rather than being
// sized to their words: on Android a box sized to its text can be rounded a pixel short of it, and
// the last word then wraps onto a line that is cut off (seen in dark at 360 dp).
export const styles = StyleSheet.create((theme) => ({
  panel: {
    alignItems: 'center',
  },
  title: {
    alignSelf: 'stretch',
    marginTop: theme.spacing.md,
  },
  text: {
    width: '100%',
    marginTop: theme.spacing.xs,
    maxWidth: EMPTY_STATE_TEXT_MAX_WIDTH,
  },
  // Button lines itself up at the start (alignSelf flex-start), so the panel centres it here.
  action: {
    marginTop: theme.spacing.lg,
    minWidth: EMPTY_STATE_BUTTON_MIN_WIDTH,
    alignSelf: 'center',
  },
  footnote: {
    alignSelf: 'stretch',
    marginTop: 14,
  },
}))
