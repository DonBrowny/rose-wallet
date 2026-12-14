import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  header: {
    rowGap: theme.gap(1),
  },
  card: {
    rowGap: theme.gap(2),
  },
  sides: {
    flexDirection: 'row',
    columnGap: theme.gap(2),
  },
  side: {
    flex: 1,
    rowGap: theme.space(1),
  },
  choices: {
    flexDirection: 'row',
    columnGap: theme.gap(1),
  },
}))
