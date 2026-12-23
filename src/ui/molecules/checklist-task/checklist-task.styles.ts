import { StyleSheet } from 'react-native-unistyles'

/** The mark's box in a task. All done (65) draws it at 26. */
export const TASK_MARK_SIZE = 24

// The done mark is a filled disc inside its box, with the check cut out of it: 208 of 256 wide, as the icon is drawn.
const DISC_SHARE = 208 / 256
const CHECK_SHARE = 0.5

export function checkSize(size: number): number {
  return Math.round(size * CHECK_SHARE)
}

// From design-handoff/html/screens/62-Home-getting-started.html: a line above each task, 10 above and below it, the
// mark 12 before the title (13.5 px drawn, so body) and its progress (11.5 px, so meta).
export const styles = StyleSheet.create((theme) => ({
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  doneTitle: {
    textDecorationLine: 'line-through',
  },
  progress: {
    marginTop: 2,
  },
  // A Button starts at the top of its row unless told otherwise.
  start: {
    alignSelf: 'center',
  },
  ring: (size: number) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: theme.colors.lineStrong,
  }),
  markBox: (size: number) => ({
    width: size,
    height: size,
    alignItems: 'center',
    justifyContent: 'center',
  }),
  disc: (size: number) => ({
    width: Math.round(size * DISC_SHARE),
    height: Math.round(size * DISC_SHARE),
    borderRadius: size / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.positive,
  }),
}))
