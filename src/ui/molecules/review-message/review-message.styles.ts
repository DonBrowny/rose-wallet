import { StyleSheet } from 'react-native-unistyles'

export const MESSAGE_CHEVRON_SIZE = 11

// The well of MessageToken, which holds the message on the other cards.
export const styles = StyleSheet.create((theme) => ({
  well: (pressed: boolean) => ({
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceInset,
    overflow: 'hidden',
    opacity: pressed ? 0.6 : 1,
  }),
  row: (isOpen: boolean) => ({
    flexDirection: 'row',
    alignItems: isOpen ? 'flex-start' : 'center',
    gap: theme.spacing.xs,
  }),
  text: {
    flex: 1,
  },
  // Beside the first line of the open message, which is 17 high.
  chevron: (isOpen: boolean) => ({
    marginTop: isOpen ? 3 : 0,
  }),
}))
