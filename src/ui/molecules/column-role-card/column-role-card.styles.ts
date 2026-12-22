import { StyleSheet } from 'react-native-unistyles'

export const ROLE_ICON_SIZE = 16
export const CHEVRON_SIZE = 13
export const DETECTED_ICON_SIZE = 11

// From design-handoff/html/screens/42-Import-tb-columns.html: a card padded 10 / 10 / 10 / 13, radius md, a 1.5 dp
// edge: brandEdge on surface1 when marked, dashed lineDefault on nothing when Not used. The name 13.5 px semibold
// (textMuted when Not used), the samples 11 px mono in textSubtle 3 below, "Detected" 10.5 px in brandLink 4 below.
// The role button 150 wide and 44 high, padded 0 10 0 12, radius md, its icon 16, label and chevron 8 apart:
// surfaceSelected with brandOnSelected text when marked, a lineDefault edge with textMuted text when Not used.
// The amount markers sit under a lineSubtle hairline, 12 below the row and 12 apart.
export const styles = StyleSheet.create((theme) => ({
  card: (marked: boolean) => ({
    paddingTop: 10,
    paddingRight: 10,
    paddingBottom: 10,
    paddingLeft: 13,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderStyle: marked ? 'solid' : 'dashed',
    borderColor: marked ? theme.colors.brandEdge : theme.colors.lineDefault,
    backgroundColor: marked ? theme.colors.surface1 : 'transparent',
  }),
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  samples: {
    marginTop: 3,
  },
  detected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xxs,
    marginTop: theme.spacing.xxs,
  },
  button: (marked: boolean, pressed: boolean) => ({
    width: 150,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingLeft: theme.spacing.sm,
    paddingRight: 10,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: marked ? theme.colors.surfaceSelected : theme.colors.lineDefault,
    backgroundColor: pressed ? theme.colors.statePressedBg : marked ? theme.colors.surfaceSelected : 'transparent',
  }),
  buttonLabel: (marked: boolean) => ({
    flex: 1,
    color: marked ? theme.colors.brandOnSelected : theme.colors.textMuted,
  }),
  extra: {
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
  },
}))
