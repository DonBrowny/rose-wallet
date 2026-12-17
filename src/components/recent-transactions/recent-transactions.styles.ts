import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    paddingHorizontal: theme.legacy.space(3),
    marginTop: theme.legacy.space(5),
    paddingBottom: 160,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: theme.legacy.space(10),
    marginTop: theme.legacy.space(3),
    marginBottom: 100,
  },
  emptyImage: {
    width: 250,
    height: 250,
  },
  emptyTitle: {
    marginBottom: theme.legacy.space(2),
    textAlign: 'center',
  },
  emptyDescription: {
    textAlign: 'center',
    marginBottom: theme.legacy.space(4),
  },
  addButton: {
    ...theme.legacy.elevation[2],
  },
  loadingContainer: {
    padding: theme.legacy.space(8),
    alignItems: 'center',
  },
  listContainer: {
    marginTop: theme.legacy.space(4),
    minHeight: 400,
  },
}))
