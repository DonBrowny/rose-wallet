import { StyleSheet } from 'react-native-unistyles'

// Sizes from the second-round sheets (screens 43, 60, 69–71): padding 10 20 20, a 36 × 4 grabber
// 16 above the label, the label 12 above the title, the title 14 above the content, the action pair
// 16 below it. The grabber and the room around it are the sheet's drag handle.
const PADDING_TOP = 10
const PADDING_BOTTOM = 20
const GRABBER_WIDTH = 36
const GRABBER_HEIGHT = 4
const GRABBER_GAP = 16
const LABEL_GAP = 12
const TITLE_GAP = 14
// A title with an icon (75 to 81): 18, 8 before the words.
export const TITLE_ICON_SIZE = 18
const ACTIONS_GAP = 16

/** The drag handle over the sheet's content: a toast above a whole sheet clears it too. */
export const HANDLE_HEIGHT = PADDING_TOP + GRABBER_HEIGHT + GRABBER_GAP

export const styles = StyleSheet.create((theme, rt) => ({
  // Drawn behind the handle and the content, so a drag moves one panel.
  background: {
    backgroundColor: theme.colors.surface2,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
  },
  handle: {
    paddingTop: PADDING_TOP,
    paddingBottom: GRABBER_GAP,
    alignItems: 'center',
  },
  grabber: {
    width: GRABBER_WIDTH,
    height: GRABBER_HEIGHT,
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.lineStrong,
  },
  sheet: {
    paddingHorizontal: theme.spacing.lg,
  },
  // For the last part of the sheet: the action pair, or the whole sheet without one. The sheet runs under the
  // navigation bar, so its foot is padded by the bottom inset. Above the keyboard it is not: the keyboard covers the
  // navigation bar.
  foot: (isKeyboardShown: boolean) => ({
    paddingBottom: PADDING_BOTTOM + (isKeyboardShown ? 0 : rt.insets.bottom),
  }),
  label: {
    marginBottom: LABEL_GAP,
  },
  // With words at the end of its line.
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xs,
  },
  // It takes the rest of the line: a long one goes on to the next.
  labelText: {
    flex: 1,
  },
  title: {
    marginBottom: TITLE_GAP,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: TITLE_GAP,
  },
  titleText: {
    flexShrink: 1,
  },
  // Padding, not a margin: a toast stays clear of the room above the buttons too.
  actions: {
    paddingTop: ACTIONS_GAP,
  },
  // Pinned, the content scrolls under them.
  pinnedActions: {
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface2,
  },
}))
