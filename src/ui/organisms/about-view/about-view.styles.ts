import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/55-About.html: parts 14 apart, 16 below the bar and 20 from the sides. The app's
// icon is a 52 dp actionPrimaryBg tile with a 26 dp icon; the name 14 to its right, the version 2 below it. The
// features are a card padded 8 by 14, a 16 dp brandLink icon 10 before each line, 7 above and below it. The privacy
// note is a surfaceInset well padded 13 by 14, its title 6 above the text.
export const ABOUT_APP_ICON_SIZE = 26
export const ABOUT_FEATURE_ICON_SIZE = 16
const APP_ICON_TILE = 52
// The app's icon is a logo, not an interface shape, so its corner is its own constant (as BrandMark's, #139).
const APP_ICON_CORNER = 14

export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: 14,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  appIcon: {
    width: APP_ICON_TILE,
    height: APP_ICON_TILE,
    borderRadius: APP_ICON_CORNER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.actionPrimaryBg,
  },
  version: {
    marginTop: 2,
  },
  features: {
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: 14,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 7,
  },
  featureIcon: {
    marginTop: 1,
  },
  featureText: {
    flex: 1,
  },
  privacy: {
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  privacyTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
}))
