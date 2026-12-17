import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  content: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  header: {
    rowGap: theme.legacy.gap(1),
  },
  card: {
    rowGap: theme.legacy.gap(2),
  },
  sides: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(2),
  },
  side: {
    flex: 1,
    rowGap: theme.legacy.space(1),
  },
  choices: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(1),
  },
}))
