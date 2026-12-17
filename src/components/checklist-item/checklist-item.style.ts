import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.legacy.space(3),
    paddingHorizontal: theme.legacy.space(4),
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 12,
    gap: theme.legacy.gap(3),
  },
  containerLocked: {
    opacity: 0.5,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconPending: {
    borderWidth: 2,
    borderColor: theme.legacy.colors.primary,
  },
  iconCompleted: {
    backgroundColor: theme.legacy.colors.success,
  },
  iconLocked: {
    borderWidth: 2,
    borderColor: theme.legacy.colors.textMuted,
  },
  content: {
    flex: 1,
    gap: theme.legacy.gap(0.5),
  },
}))
