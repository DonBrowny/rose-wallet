import { StyleSheet } from 'react-native-unistyles'

export const FILE_CHIP_ICON_SIZE = 18

// From design-handoff/html/screens/29-Import-working.html: a surface1 card 12 by 14, a 36 dp surfaceSelected
// tile 12 before the text, the name 13.5 px at 500 (body) and the detail 11.5 px (meta) in textSubtle 2 below.
export const styles = StyleSheet.create((theme) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.tile,
    backgroundColor: theme.colors.surfaceSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  detail: {
    marginTop: 2,
  },
}))
