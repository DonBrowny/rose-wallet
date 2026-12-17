import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.legacy.space(2),
    paddingVertical: theme.legacy.space(1),
    borderRadius: 16,
    gap: theme.legacy.gap(1),
  },
}))
