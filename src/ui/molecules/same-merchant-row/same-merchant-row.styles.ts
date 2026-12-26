import { StyleSheet } from 'react-native-unistyles'

export const SAME_MERCHANT_ICON_SIZE = 17

// The merge suggestion of design-handoff/html/screens/37-Import-merchants.html: a surfaceSelected row with a brandEdge
// edge, padded 10 by 12, its parts 10 apart.
export const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.brandEdge,
    backgroundColor: theme.colors.surfaceSelected,
  },
  text: {
    flex: 1,
    color: theme.colors.brandOnSelected,
  },
}))
