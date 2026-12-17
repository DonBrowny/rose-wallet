import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.legacy.space(3),
    marginVertical: theme.legacy.space(1),
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 16,
    gap: theme.legacy.space(3),
    ...theme.legacy.elevation[1],
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: theme.legacy.typography.size.pLg,
    fontFamily: theme.legacy.typography.family.bold,
    color: theme.legacy.colors.onSurface,
  },
  content: {
    flex: 1,
    gap: theme.legacy.space(1),
  },
  rightColumn: {
    alignItems: 'flex-end',
    gap: theme.legacy.space(1),
  },
  amount: {
    fontSize: theme.legacy.typography.size.pLg,
    fontFamily: theme.legacy.typography.family.monoBold,
    color: theme.legacy.colors.onSurface,
  },
  date: {
    textAlign: 'right',
  },
}))
