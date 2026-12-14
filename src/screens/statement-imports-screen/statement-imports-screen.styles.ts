import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  list: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  empty: {
    alignItems: 'center',
    paddingTop: theme.space(10),
  },
}))
