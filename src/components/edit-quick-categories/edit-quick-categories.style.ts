import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  overlay: {
    borderRadius: 16,
    padding: 0,
    width: '90%',
    maxWidth: 400,
  },
  content: {
    padding: theme.legacy.space(5),
    gap: theme.legacy.gap(2),
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
  counter: {
    textAlign: 'center',
  },
  scrollView: {
    maxHeight: 200,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: theme.legacy.gap(2),
    marginTop: theme.legacy.space(2),
  },
  button: {
    flex: 1,
  },
}))
