import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
  },
  list: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  empty: {
    alignItems: 'center',
    paddingTop: theme.legacy.space(10),
  },
}))
