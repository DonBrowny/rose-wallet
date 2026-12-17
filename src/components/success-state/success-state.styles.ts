import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.legacy.space(6),
  },
  lottieAnimation: {
    width: 250,
    height: 250,
  },
  title: {
    textAlign: 'center',
    marginTop: theme.legacy.space(4),
  },
  description: {
    textAlign: 'center',
    marginTop: theme.legacy.space(2),
  },
  button: {
    marginTop: theme.legacy.space(6),
    minWidth: 180,
  },
}))
