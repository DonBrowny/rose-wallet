import { StyleSheet } from 'react-native-unistyles'

export const ITEM_ICON_SIZE = 18

// From design-handoff/html/screens/42-Import-tb-columns.html: a surface2 card with a lineDefault edge, radius md,
// padded 12 by 14, its rows 8 apart under the "Rose needs" label. A row: an 18 dp mark, 9 before the item
// (12.5 px medium) and its detail (11.5 px, textSubtle), which ends in "…" when it is too long.
export const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surface2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
  },
  detail: {
    flex: 1,
    minWidth: 0,
  },
}))
