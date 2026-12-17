import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(1),
  },
  button: {
    flex: 1,
  },
}))
