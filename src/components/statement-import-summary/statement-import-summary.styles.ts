import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  card: {
    rowGap: theme.legacy.gap(1),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: theme.legacy.gap(2),
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(1),
  },
  button: {
    flex: 1,
  },
}))
