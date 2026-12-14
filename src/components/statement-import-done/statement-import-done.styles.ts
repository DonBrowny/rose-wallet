import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
    alignItems: 'center',
  },
  card: {
    alignSelf: 'stretch',
    rowGap: theme.gap(1),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  button: {
    alignSelf: 'stretch',
  },
}))
