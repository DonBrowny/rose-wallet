import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  scroll: {
    flexGrow: 0,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
  },
  grid: {
    paddingVertical: theme.space(1),
  },
  row: (isSelected: boolean, isCandidate: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 36,
    borderLeftWidth: 3,
    borderLeftColor: isSelected ? theme.colors.primary : 'transparent',
    backgroundColor: isSelected ? theme.colors.accentPurple : isCandidate ? theme.colors.accentYellow : 'transparent',
  }),
  rowNumber: {
    width: 32,
    textAlign: 'center',
  },
  cell: {
    width: 120,
    paddingHorizontal: theme.space(2),
  },
}))
