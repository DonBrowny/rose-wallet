import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 24,
    padding: theme.legacy.space(4),
    gap: theme.legacy.gap(1),
    ...theme.legacy.elevation[2],
  },
  locked: {
    opacity: 0.7,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.legacy.gap(2),
  },
  title: {
    flex: 1,
  },
  button: {
    width: 150,
  },
}))
