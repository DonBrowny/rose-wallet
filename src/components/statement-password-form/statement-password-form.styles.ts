import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.gap(1),
  },
  button: {
    flex: 1,
  },
}))
