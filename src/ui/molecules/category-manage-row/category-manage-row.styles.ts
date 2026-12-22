import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/72-Categories-manage.html: rows at least 56 high, padded 10 by 14, the parts 12
// apart, a hairline between rows; the subtitle 2 under the name; a 14 dp chevron in iconSubtle. The markup draws a
// 34 tile; DESIGN-TODO item 13 makes every row's tile 36.
export const CATEGORY_MANAGE_ROW_CHEVRON_SIZE = 14

export const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean, divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopWidth: divider ? 1 : 0,
    borderTopColor: theme.colors.lineSubtle,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  subtitle: {
    marginTop: 2,
  },
}))
