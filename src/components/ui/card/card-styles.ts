import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 24,
    padding: theme.legacy.space(4),
    ...theme.legacy.elevation[2],
  },
}))
