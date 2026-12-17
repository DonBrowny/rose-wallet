import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// The screens draw the browser's own range input in brand (02-Onboarding-budget, 06-Home-budget-sheet),
// so the slider is Android's own SeekBar, coloured from the theme. 44 high: the touch target.
export const SLIDER_HEIGHT = 44

// The design draws the track 4 high (RESPONSE-contrast.md). Android's SeekBar draws its own only 2
// high, so the slider draws the track and the fill itself, 4 high, behind the SeekBar. The SeekBar keeps
// the thumb's centre 16 from each end, so the drawn track uses the same inset and the thumb sits on
// the end of the drawn fill.
export const TRACK_HEIGHT = 4
export const TRACK_INSET = 16

export const styles = StyleSheet.create((theme) => ({
  container: {
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  // Android also draws the empty part of its own track at about 30% opacity, which hides a pale
  // colour. The drawn track is at full strength; the SeekBar's own track and fill are drawn in the
  // same colours on top, inside the drawn ones.
  track: (disabled: boolean) => ({
    position: 'absolute',
    left: TRACK_INSET,
    right: TRACK_INSET,
    height: TRACK_HEIGHT,
    backgroundColor: trackColor(theme, disabled),
  }),
  // The filled part, from the start of the track to the thumb. `fraction` is 0 to 1.
  fill: (disabled: boolean, fraction: number) => ({
    width: `${fraction * 100}%`,
    height: TRACK_HEIGHT,
    backgroundColor: fillColor(theme, disabled),
  }),
  slider: {
    height: SLIDER_HEIGHT,
  },
}))

/**
 * The empty track: sliderTrack (at least 3:1 against the screen). Disabled, it is lineDefault, so the
 * grey disabled fill still stands out from it.
 */
function trackColor(theme: AppTheme, disabled: boolean): string {
  return disabled ? theme.colors.lineDefault : theme.colors.sliderTrack
}

/** The fill and thumb: brand, or the disabled foreground. */
function fillColor(theme: AppTheme, disabled: boolean): string {
  return disabled ? theme.colors.actionDisabledFg : theme.colors.brand
}

/**
 * The slider takes its colours as props, not styles: the fill and thumb in brand, the empty track in
 * the same colour as the track drawn behind it. Disabled, the fill and thumb take the disabled
 * foreground. Slider passes this to withUnistyles, so the colours follow the theme like a style does.
 */
export function sliderColorProps(theme: AppTheme, disabled: boolean) {
  const fill = fillColor(theme, disabled)

  return {
    minimumTrackTintColor: fill,
    maximumTrackTintColor: trackColor(theme, disabled),
    thumbTintColor: fill,
  }
}
