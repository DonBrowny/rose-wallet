import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/33-Import-which.html: rows at least 56 high, 12 by 14, the chosen one on
// surfaceSelected. A 20 dp ring 12 before the text, 2 wide: brand around a 10 dp brand dot when chosen,
// lineStrong otherwise. The label 13.5 px at 500 (body), the detail 11.5 px (meta) in textSubtle 2 below.
export const styles = StyleSheet.create((theme) => ({
  list: {
    overflow: 'hidden',
  },
  row: (selected: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: selected ? theme.colors.surfaceSelected : pressed ? theme.colors.statePressedBg : 'transparent',
  }),
  radio: (selected: boolean) => ({
    width: 20,
    height: 20,
    borderRadius: theme.radius.chip,
    borderWidth: 2,
    borderColor: selected ? theme.colors.brand : theme.colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  }),
  dot: {
    width: 10,
    height: 10,
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.brand,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  detail: {
    marginTop: 2,
  },
}))
