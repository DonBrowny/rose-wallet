import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
    paddingHorizontal: theme.legacy.space(3),
  },
  section: {
    backgroundColor: theme.legacy.colors.surface,
    borderRadius: 12,
    padding: theme.legacy.space(4),
    marginBottom: theme.legacy.space(2),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    marginBottom: theme.legacy.space(2),
  },
}))
