import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  card: {
    rowGap: theme.gap(1),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: theme.gap(2),
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.gap(1),
  },
  button: {
    flex: 1,
  },
}))
