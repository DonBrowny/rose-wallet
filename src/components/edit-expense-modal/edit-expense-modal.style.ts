import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  overlay: {
    borderRadius: 16,
    padding: 0,
    width: '90%',
    maxWidth: 360,
  },
  overlayContent: {
    padding: theme.legacy.space(5),
    gap: theme.legacy.gap(2),
  },
  loadingContainer: {
    padding: theme.legacy.space(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    padding: theme.legacy.space(4),
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.legacy.gap(3),
  },
}))
