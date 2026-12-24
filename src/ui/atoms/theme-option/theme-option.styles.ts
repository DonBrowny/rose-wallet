import { themes, type ThemeName } from '@/theme/themes'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/12-Settings.html and the Theme picker of the Molecules board: a surface2 button
// with a lineDefault edge, 10 above, 9 below and 6 at the sides, the swatch 8 above the name. Chosen: surfaceSelected,
// a brandEdge edge and elevation.selected.
// The swatch is 56 by 38 inside a 1 px edge. Its bars are 6 and 8 high.
const SWATCH_WIDTH = 58
const SWATCH_HEIGHT = 40

export const styles = StyleSheet.create((theme) => ({
  option: (selected: boolean, pressed: boolean) => ({
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingTop: 10,
    paddingBottom: 9,
    paddingHorizontal: 3,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    borderColor: selected ? theme.colors.brandEdge : theme.colors.lineDefault,
    backgroundColor: pressed
      ? theme.colors.statePressedBg
      : selected
        ? theme.colors.surfaceSelected
        : theme.colors.surface2,
    boxShadow: selected ? theme.elevation.selected.boxShadow : undefined,
  }),
  swatch: {
    flexDirection: 'row',
    width: SWATCH_WIDTH,
    height: SWATCH_HEIGHT,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    borderRadius: theme.radius.sm,
    overflow: 'hidden',
  },
  // The three colours of a screen are those of the theme it stands for, whichever theme is on.
  screen: (name: ThemeName) => ({
    flex: 1,
    justifyContent: 'flex-end',
    gap: theme.spacing.xxs,
    padding: 6,
    backgroundColor: themes[name].colors.bgScreen,
  }),
  card: (name: ThemeName) => ({
    width: '70%',
    height: 6,
    borderRadius: theme.radius.chip,
    backgroundColor: themes[name].colors.surface1,
  }),
  accent: (name: ThemeName) => ({
    width: '45%',
    height: 8,
    borderRadius: theme.radius.chip,
    backgroundColor: themes[name].colors.brand,
  }),
}))
