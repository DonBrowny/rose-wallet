import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
    paddingTop: theme.legacy.space(4),
  },
  // A dynamic style, not a spread of a style: Unistyles cannot follow a style that is spread into an object.
  listContent: (paddingBottom: number) => ({
    padding: theme.legacy.space(4),
    paddingBottom,
  }),
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.legacy.space(4),
  },
  emptyImage: {
    width: 200,
    height: 200,
    marginBottom: theme.legacy.space(4),
  },
  emptyTitle: {
    marginBottom: theme.legacy.space(2),
    textAlign: 'center',
  },
  emptyDescription: {
    textAlign: 'center',
  },
}))
