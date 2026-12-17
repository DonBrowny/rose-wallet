import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.legacy.colors.grey0,
    borderRadius: 12,
    paddingVertical: theme.legacy.space(3),
    paddingHorizontal: theme.legacy.space(4),
    marginTop: theme.legacy.space(4),
    marginBottom: theme.legacy.space(2),
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.space(2),
  },
  iconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.legacy.colors.accentPurple,
    justifyContent: 'center',
    alignItems: 'center',
  },
  right: {
    alignItems: 'flex-end',
  },
  total: {
    color: theme.legacy.colors.error,
  },
}))
