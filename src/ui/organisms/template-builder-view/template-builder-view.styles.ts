import { StyleSheet } from 'react-native-unistyles'

export const NOTE_ICON_SIZE = 15
export const QUESTION_ICON_SIZE = 18
export const STEP_BARS_WIDTH = 120

// From design-handoff/html/screens/40 to 48 (Import-tb-*): the step indicator 4 under the app bar and 20 from the
// sides; the body 14 under it, 20 from the sides, its parts 14 apart (12 on the columns step), 28 under the last.
// The date question: a surface1 card with a 1.5 dp warningEdge edge, padded 14, its icon and title 8 apart, the text
// 5 under them and the options 10 under that. The reason a template can't read the file: a warningFill strip with a
// warningEdge edge, padded 13 by 14, an 18 dp warningIcon 10 before the text. The preview: rows padded 10 by 14
// under lineSubtle hairlines, the description and the amount 12 apart. Notes above the buttons: a 15 dp icon, 8 apart.
export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  steps: {
    paddingTop: theme.spacing.xxs,
    paddingHorizontal: theme.spacing.lg,
  },
  content: (gap: number) => ({
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28,
    gap,
  }),
  columnsIntro: {
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  sticky: {
    paddingHorizontal: theme.spacing.lg,
  },
  columns: {
    paddingTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28,
    gap: theme.spacing.sm,
  },
  question: {
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.warningEdge,
    backgroundColor: theme.colors.surface1,
  },
  questionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  questionText: {
    marginTop: 5,
    marginBottom: 10,
  },
  reason: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  reasonIcon: {
    marginTop: 1,
  },
  reasonText: {
    flex: 1,
  },
  previewRow: (divided: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopWidth: divided ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
  }),
  previewText: {
    flex: 1,
    minWidth: 0,
  },
  previewDate: {
    marginTop: 2,
  },
  more: {
    alignSelf: 'flex-start',
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  noteText: {
    flex: 1,
  },
}))
