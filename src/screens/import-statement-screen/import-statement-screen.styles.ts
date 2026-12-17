import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  panel: {
    flex: 1,
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
    backgroundColor: theme.legacy.colors.background,
  },
  link: {
    textAlign: 'center',
    paddingVertical: theme.legacy.space(1),
  },
  list: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  listHeader: {
    rowGap: theme.legacy.gap(1),
  },
}))
