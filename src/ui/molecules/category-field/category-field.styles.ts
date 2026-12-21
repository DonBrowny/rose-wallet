import { FIELD_HEIGHT } from '@/ui/atoms/text-field/text-field.styles'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/59-Expense-edit.html: TextField's box (48 high, 14 at the sides, a
// lineStrong edge on surface2), the small (26 dp) category tile 10 before the name and a 14 dp chevron at the end.
export const CATEGORY_FIELD_CHEVRON_SIZE = 14

export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: 7,
  },
  field: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: FIELD_HEIGHT,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    borderColor: theme.colors.lineStrong,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surface2,
  }),
  value: {
    flex: 1,
  },
}))
