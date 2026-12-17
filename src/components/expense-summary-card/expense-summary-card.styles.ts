import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: theme.legacy.space(4),
    marginBottom: theme.legacy.space(4),
    gap: theme.legacy.space(4),
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.legacy.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  amount: {
    marginVertical: theme.legacy.space(1),
  },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.space(1),
  },
  countContainer: {
    alignItems: 'center',
    paddingLeft: theme.legacy.space(3),
    borderLeftWidth: 1,
    borderLeftColor: theme.legacy.colors.grey2,
  },
  countNumber: {
    marginBottom: theme.legacy.space(0.5),
  },
}))
