import { StyleSheet } from 'react-native-unistyles'

export const CHOICE_ICON_SIZE = 14

// From design-handoff/html/screens/35-Import-duplicates.html and 36: a surface1 card padded 14, 12 between its
// parts, its edge brandEdge when the row is marked different (36). Two sides 12 apart with a lineSubtle rule:
// the label (10.5 px, so label) in textSubtle, the merchant 13.5 px at 500 (body) 6 below, the amount 19 px in
// display type (headingSm) 3 below, the date 11.5 px (meta) 2 below, the source mark 6 below. The choice is a
// surfaceInset well padded 3 with a lineDefault edge; two options 44 high, 4 apart: the chosen one on
// surfaceSelected with a 1.5 brandEdge edge, a check and its label in brandOnSelected at 600, the other in
// textMuted at 500.
export const styles = StyleSheet.create((theme) => ({
  card: (different: boolean) => ({
    padding: 14,
    gap: theme.spacing.sm,
    ...(different ? { borderColor: theme.colors.brandEdge } : {}),
  }),
  sides: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.spacing.sm,
  },
  side: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  rule: {
    width: 1,
    backgroundColor: theme.colors.lineSubtle,
  },
  merchant: {
    alignSelf: 'stretch',
    marginTop: 6,
  },
  amount: {
    marginTop: 3,
  },
  date: {
    marginTop: 2,
  },
  source: {
    marginTop: 6,
  },
  choices: {
    flexDirection: 'row',
    gap: theme.spacing.xxs,
    padding: 3,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surfaceInset,
  },
  choice: (selected: boolean) => ({
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: theme.radius.md - 3,
    ...(selected
      ? { backgroundColor: theme.colors.surfaceSelected, borderWidth: 1.5, borderColor: theme.colors.brandEdge }
      : {}),
  }),
  choiceLabel: (selected: boolean) => ({
    color: selected ? theme.colors.brandOnSelected : theme.colors.textMuted,
  }),
}))
