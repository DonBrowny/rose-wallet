import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  panel: {
    flex: 1,
    padding: theme.space(4),
    rowGap: theme.gap(2),
    backgroundColor: theme.colors.background,
  },
  link: {
    textAlign: 'center',
    paddingVertical: theme.space(1),
  },
  list: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  listHeader: {
    rowGap: theme.gap(1),
  },
}))
