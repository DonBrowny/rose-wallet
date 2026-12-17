import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flexShrink: 0,
    paddingHorizontal: theme.legacy.space(2),
    paddingVertical: theme.legacy.space(1),
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.gap(1),
  },
  pending: {
    backgroundColor: theme.legacy.colors.warning,
  },
  done: {
    backgroundColor: theme.legacy.colors.success,
  },
  locked: {
    backgroundColor: theme.legacy.colors.grey3,
  },
  rejected: {
    backgroundColor: theme.legacy.colors.error,
  },
}))
