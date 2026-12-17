import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
  },
  content: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  card: {
    rowGap: theme.legacy.gap(1),
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(1),
  },
  button: {
    flex: 1,
  },
}))
