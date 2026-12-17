import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    paddingTop: theme.legacy.space(4),
  },
  scrollContent: {
    flexGrow: 1,
    gap: theme.legacy.gap(1),
  },
  progressContainer: {
    paddingHorizontal: theme.legacy.space(4),
    marginBottom: theme.legacy.space(3),
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.gap(1),
    backgroundColor: theme.legacy.colors.grey2,
    paddingHorizontal: theme.legacy.space(3),
    paddingVertical: theme.legacy.space(1),
    borderRadius: 20,
  },
  cardContainer: {
    alignItems: 'center',
    paddingHorizontal: theme.legacy.space(4),
    paddingBottom: theme.legacy.space(4),
  },
  actionsRow: {
    paddingHorizontal: theme.legacy.space(4),
    paddingTop: theme.legacy.space(2),
    paddingBottom: theme.legacy.space(4),
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.legacy.gap(8),
  },
  iconCircleBase: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.legacy.elevation[2],
  },
  rejectCircle: (disabled: boolean) => ({
    backgroundColor: disabled ? theme.legacy.colors.grey3 : theme.legacy.colors.accentRed,
  }),
  confirmCircle: (disabled: boolean) => ({
    backgroundColor: disabled ? theme.legacy.colors.grey3 : theme.legacy.colors.success,
  }),
  rejectColor: (disabled: boolean) => ({
    color: disabled ? theme.legacy.colors.grey2 : theme.legacy.colors.error,
  }),
  confirmColor: (disabled: boolean) => ({
    color: disabled ? theme.legacy.colors.grey2 : theme.legacy.colors.success,
  }),
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
}))
