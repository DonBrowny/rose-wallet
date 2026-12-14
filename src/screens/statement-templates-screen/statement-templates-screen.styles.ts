import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  card: {
    rowGap: theme.gap(1),
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.gap(1),
  },
  button: {
    flex: 1,
  },
}))
