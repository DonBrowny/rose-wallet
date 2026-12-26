import { StyleSheet } from 'react-native-unistyles'

// As the rows of Settings › Categories (CategoryManageRow), on the screen's ground: a list of hundreds has no card.
export const MERCHANT_ROW_CHEVRON_SIZE = 14

export const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.lineSubtle,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  detail: {
    marginTop: 2,
  },
}))
