import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.legacy.space(6),
    gap: theme.legacy.gap(2),
    backgroundColor: theme.legacy.colors.background,
  },
  message: {
    textAlign: 'center',
  },
  button: {
    marginTop: theme.legacy.space(4),
    paddingHorizontal: theme.legacy.space(6),
  },
}))
