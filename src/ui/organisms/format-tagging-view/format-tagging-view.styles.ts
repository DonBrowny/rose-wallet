import { StyleSheet } from 'react-native-unistyles'

export const ROW_ICON_SIZE = 16
export const ROW_STATE_ICON_SIZE = 15
export const SENDER_ICON_SIZE = 16

/**
 * How a word of the message is drawn: tagged or not, joined to the tagged word before or after it, and whether
 * it starts or ends a run of text between spaces ("swiggy@ybl(UPI" is two words with no space between them).
 */
export interface WordLook {
  tagged: boolean
  joinsBefore: boolean
  joinsAfter: boolean
  startsRun: boolean
  endsRun: boolean
}

// The gap between two words, which a tagged word covers to join the next one.
const WORD_GAP = 3
const WORD_PADDING = 5
// A word is 25 high, and lines are 5 apart: the touch reaches 2 above and below it, and 1 into the gap at
// each side, so two words never share a touch. The screen draws words too close together for 44.
export function wordHitSlop({ startsRun, endsRun }: WordLook) {
  return { top: 2, bottom: 2, left: startsRun ? 1 : 0, right: endsRun ? 1 : 0 }
}

// From design-handoff/html/screens/17-Format-detail.html. The screen draws only the first step, with no word
// tagged; a tagged word is drawn as the screens draw a value in a message (13, 16, 18): surfaceSelected in
// brandOnSelected. The screen rounds a word 5 and the step bars are 2 high; the nearest theme radius is sm (6),
// and StepDots draws its bars 3 high.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  status: {
    marginLeft: theme.spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 18,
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
  steps: {
    marginTop: theme.spacing.lg,
  },
  exampleLabel: {
    marginTop: theme.spacing.md,
  },
  prompt: {
    marginTop: theme.spacing.xs,
  },
  promptText: {
    marginTop: 7,
  },
  message: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 5,
    columnGap: WORD_GAP,
    marginTop: theme.spacing.md,
    padding: 11,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surfaceInset,
  },
  // A run of words with no space between them stays on one line, unless it is wider than the message. A run
  // whose last word is joined to the next run covers the gap between them.
  run: (joinsNext: boolean) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    marginRight: joinsNext ? -WORD_GAP : 0,
  }),
  word: ({ tagged, joinsBefore, joinsAfter, startsRun, endsRun }: WordLook, pressed: boolean) => ({
    maxWidth: '100%',
    paddingVertical: 4,
    paddingLeft: startsRun ? WORD_PADDING : 0,
    paddingRight: !endsRun ? 0 : joinsAfter ? WORD_PADDING + WORD_GAP : WORD_PADDING,
    borderTopLeftRadius: joinsBefore ? 0 : theme.radius.sm,
    borderBottomLeftRadius: joinsBefore ? 0 : theme.radius.sm,
    borderTopRightRadius: joinsAfter ? 0 : theme.radius.sm,
    borderBottomRightRadius: joinsAfter ? 0 : theme.radius.sm,
    backgroundColor: tagged ? theme.colors.surfaceSelected : pressed ? theme.colors.statePressedBg : undefined,
  }),
  wordText: (tagged: boolean) => ({
    color: tagged ? theme.colors.brandOnSelected : theme.colors.textMuted,
  }),
  received: {
    marginTop: 7,
  },
  rows: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.md,
  },
  row: (active: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 54,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: active ? theme.colors.brand : theme.colors.lineDefault,
    backgroundColor: pressed
      ? theme.colors.statePressedBg
      : active
        ? theme.colors.surfaceSelected
        : theme.colors.surface1,
  }),
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowValue: {
    marginTop: 3,
  },
  error: {
    marginBottom: 10,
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
