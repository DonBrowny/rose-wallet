import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
  },
  contentContainer: {
    flex: 1,
    paddingTop: theme.legacy.space(3),
    paddingHorizontal: theme.legacy.space(4),
    gap: theme.legacy.gap(3),
  },
  title: {
    marginBottom: theme.legacy.space(2),
  },
}))
