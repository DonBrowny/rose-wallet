import { StyleSheet } from 'react-native-unistyles'

/** below: the tip sits under the element, with its arrow at the top. above: over it, with its arrow at the foot. */
export type CoachmarkSide = 'below' | 'above'

// From design-handoff/html/screens/63-Tour-formats.html: the arrow is a square of 14 turned by 45 degrees, half of it
// inside the tip.
export const ARROW_SIZE = 14
const ARROW_RADIUS = 2
const ARROW_OFFSET = -ARROW_SIZE / 2

const BUTTON_HEIGHT = 40
/** Makes a 40 high button take a touch of 44. */
export const BUTTON_HIT_SLOP = { top: 2, bottom: 2 }

// The text is bgScreen, a little transparent: .86 the text, .75 the step, .85 Skip.
const TEXT_OPACITY = 0.86
const STEP_OPACITY = 0.75
const SKIP_OPACITY = 0.85
const PRESSED_OPACITY = 0.6

export const styles = StyleSheet.create((theme) => ({
  // Inverted, like the toast: a textPrimary ground, bgScreen text, and the dialog's elevation. That shadow falls
  // downwards: a tip over its element has none, or it would shade the one thing the tour leaves clear.
  tip: (side: CoachmarkSide) => ({
    paddingTop: 14,
    paddingRight: 14,
    paddingBottom: theme.spacing.sm,
    paddingLeft: theme.spacing.md,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.textPrimary,
    ...theme.elevation.dialog,
    boxShadow: side === 'above' ? undefined : theme.elevation.dialog.boxShadow,
  }),
  arrow: (side: CoachmarkSide, left: number) => ({
    position: 'absolute',
    left,
    ...(side === 'below' ? { top: ARROW_OFFSET } : { bottom: ARROW_OFFSET }),
    width: ARROW_SIZE,
    height: ARROW_SIZE,
    borderRadius: ARROW_RADIUS,
    backgroundColor: theme.colors.textPrimary,
    transform: [{ rotate: '45deg' }],
  }),
  // As high as its text, until the tip has less room than that (a small screen, large text): then it scrolls.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  title: {
    color: theme.colors.bgScreen,
  },
  text: {
    marginTop: 5,
    color: theme.colors.bgScreen,
    opacity: TEXT_OPACITY,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  step: {
    flex: 1,
    color: theme.colors.bgScreen,
    opacity: STEP_OPACITY,
  },
  skip: (pressed: boolean) => ({
    height: BUTTON_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
    opacity: pressed ? PRESSED_OPACITY : SKIP_OPACITY,
  }),
  skipLabel: {
    color: theme.colors.bgScreen,
  },
  next: (pressed: boolean) => ({
    height: BUTTON_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: theme.radius.button,
    backgroundColor: theme.colors.bgScreen,
    opacity: pressed ? SKIP_OPACITY : 1,
  }),
  nextLabel: {
    color: theme.colors.textPrimary,
  },
}))
