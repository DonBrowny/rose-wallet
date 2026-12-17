import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
    paddingHorizontal: theme.legacy.space(4),
    paddingVertical: theme.legacy.space(4),
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: theme.legacy.gap(1),
  },
  emptyStateDescription: {
    textAlign: 'center',
  },
  patternsListContent: {
    rowGap: theme.legacy.gap(1),
    paddingBottom: theme.legacy.space(15),
  },
}))
