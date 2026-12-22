import { StyleSheet } from 'react-native-unistyles'

export const OPTION_ICON_SIZE = 18

// From design-handoff/html/screens/43-Import-tb-role-sheet.html: the column's values in 11.5 px mono textSubtle,
// 4 under the title and 14 above the options. The options in one surface1 card with a lineDefault edge, under
// lineSubtle hairlines: at least 52 high, padded 10 by 14, an 18 dp brandLink icon 12 before the title (13.5 px
// medium) and its line (11 px textSubtle, 2 below). The chosen one on surfaceSelected with an 18 dp brand check;
// Not used has an iconSubtle icon.
export const styles = StyleSheet.create((theme) => ({
  samples: {
    marginTop: -10,
    marginBottom: 6,
  },
  list: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surface1,
    overflow: 'hidden',
  },
  option: (divided: boolean, selected: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopWidth: divided ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: selected ? theme.colors.surfaceSelected : pressed ? theme.colors.statePressedBg : 'transparent',
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  detail: {
    marginTop: 2,
  },
}))
