import { StyleSheet } from 'react-native-unistyles'

// Sub-screen bar, from the second-round screens (12, 47, 49): padding 6 20 0, at least 48 high, the
// Back button 2 from the title and pulled 12 into the padding, so its 20 dp arrow lines up with the
// screen's 20 dp edge.
const SUB_PADDING_TOP = 6
const SUB_MIN_HEIGHT = 48
const SUB_GAP = 2
// A 44 dp button around a 20 dp icon has 12 dp to spare on each side.
const BUTTON_OVERHANG = -12

// Home bar, from screens 04, 05 and 26: padding 16 20 4, an 8 dp brand mark 8 from the month, and
// History and Settings 19 dp icons 16 apart. Their 44 dp buttons overlap by 9 dp so the icons sit
// where the screens draw them, and give back their extra height so the bar is as high as drawn.
const HOME_PADDING_TOP = 16
const HOME_PADDING_BOTTOM = 4
const MARK_SIZE = 8
export const HOME_ICON_SIZE = 19
const HOME_ICON_GAP = 16
const HOME_BUTTON_SIZE = 44
const HOME_BUTTON_OVERLAP = HOME_ICON_GAP + HOME_ICON_SIZE - HOME_BUTTON_SIZE

export const styles = StyleSheet.create((theme, rt) => ({
  // safeTop: the bar is the screen's header (an Expo Router header), so it pads the status bar.
  sub: (safeTop: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: SUB_GAP,
    minHeight: SUB_MIN_HEIGHT,
    paddingTop: SUB_PADDING_TOP + (safeTop ? rt.insets.top : 0),
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.bgScreen,
  }),
  back: {
    marginLeft: BUTTON_OVERHANG,
  },
  title: {
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  home: (safeTop: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: HOME_PADDING_TOP + (safeTop ? rt.insets.top : 0),
    paddingBottom: HOME_PADDING_BOTTOM,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.bgScreen,
  }),
  month: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  // The screens round the mark 2. There is no radius token that small; a third of radius.sm is 2 in
  // Light and 2.7 in the dark themes.
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
    borderRadius: theme.radius.sm / 3,
    backgroundColor: theme.colors.brand,
  },
  homeActions: {
    flexDirection: 'row',
    marginVertical: BUTTON_OVERHANG,
    marginRight: BUTTON_OVERHANG,
  },
  homeSecond: {
    marginLeft: HOME_BUTTON_OVERLAP,
  },
}))
