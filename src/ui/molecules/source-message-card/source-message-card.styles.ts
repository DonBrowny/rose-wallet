import { StyleSheet } from 'react-native-unistyles'

export type SourceMessageCardForm = 'detail' | 'edit'

/** Icon sizes drawn on 58 (detail heading) and 59 (edit title). */
export const SOURCE_ICON_SIZE = { detail: 14, edit: 15 } as const

// From design-handoff/html/screens/58-Expense-detail-sms.html (a dashed lineStrong card: 14 padding,
// the heading 9 above the text, the footnote 10 below it) and 59-Expense-edit.html (a solid card: 13
// by 14, the title row 8 above the text, the footnote 8 below it).
export const styles = StyleSheet.create((theme) => ({
  card: (form: SourceMessageCardForm) => ({
    paddingVertical: form === 'detail' ? 14 : 13,
    paddingHorizontal: 14,
  }),
  head: (form: SourceMessageCardForm) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: form === 'detail' ? 7 : theme.spacing.xs,
    marginBottom: form === 'detail' ? 9 : theme.spacing.xs,
  }),
  title: {
    flexShrink: 1,
  },
  date: {
    marginLeft: 'auto',
  },
  footnote: (form: SourceMessageCardForm) => ({
    marginTop: form === 'detail' ? 10 : theme.spacing.xs,
  }),
}))
