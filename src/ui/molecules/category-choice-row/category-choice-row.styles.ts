import { StyleSheet } from 'react-native-unistyles'

// From screens 76 and 80: a card at least 56 high, 9 by 12 padding, the tile, the text and "Change" 12 apart, the
// second line 3 under the name.
export const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 56,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    borderColor: theme.colors.lineDefault,
    backgroundColor: pressed ? theme.colors.statePressedBg : theme.colors.surface1,
  }),
  text: {
    flex: 1,
    gap: 3,
  },
}))
