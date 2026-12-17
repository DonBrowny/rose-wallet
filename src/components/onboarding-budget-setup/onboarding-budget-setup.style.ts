import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.legacy.gap(2),
  },
  inputContainer: {
    borderWidth: 1,
    borderColor: theme.legacy.colors.grey3,
    borderRadius: 12,
    paddingHorizontal: theme.legacy.space(3),
    paddingVertical: theme.legacy.space(2),
  },
}))
