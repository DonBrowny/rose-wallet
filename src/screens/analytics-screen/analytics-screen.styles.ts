import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
    paddingHorizontal: theme.legacy.space(3),
  },
  underConstructionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: theme.legacy.space(10),
    marginTop: theme.legacy.space(3),
    marginBottom: 100,
  },
  constructionImage: {
    width: 250,
    height: 250,
  },
  constructionTitle: {
    marginBottom: theme.legacy.space(2),
    textAlign: 'center',
  },
  constructionDescription: {
    textAlign: 'center',
    marginBottom: theme.legacy.space(4),
  },
  historyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.space(2),
    backgroundColor: theme.legacy.colors.primary,
    paddingHorizontal: theme.legacy.space(5),
    paddingVertical: theme.legacy.space(3),
    borderRadius: 25,
  },
  comingSoonButton: {
    backgroundColor: theme.legacy.colors.grey4,
    paddingHorizontal: theme.legacy.space(6),
    paddingVertical: theme.legacy.space(3),
    borderRadius: 25,
    shadowColor: theme.legacy.colors.grey3,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    marginRight: theme.legacy.space(2),
  },
}))
