import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// The screens draw the browser's own range input in brand (02-Onboarding-budget, 06-Home-budget-sheet),
// so the slider is Android's own SeekBar, coloured from the theme. 44 high: the touch target.
export const SLIDER_HEIGHT = 44

// Android's SeekBar draws its track 2 high and keeps the thumb's centre 16 from each end. The track
// drawn behind it uses the same numbers, so the native fill lies exactly on it.
export const TRACK_HEIGHT = 2
export const TRACK_INSET = 16

export const styles = StyleSheet.create((theme) => ({
  container: {
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  // Android draws the empty part of its own track at about 30% opacity, which hides a pale track
  // colour. So the empty track is drawn here at full strength, and the SeekBar's own is drawn in
  // the same colour on top of it.
  track: (disabled: boolean) => ({
    position: 'absolute',
    left: TRACK_INSET,
    right: TRACK_INSET,
    height: TRACK_HEIGHT,
    backgroundColor: trackColor(theme, disabled),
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

/**
 * The slider takes its colours as props, not styles: the fill and thumb in brand, the empty track in
 * the same colour as the track drawn behind it. Disabled, the fill and thumb take the disabled
 * foreground. Slider passes this to withUnistyles, so the colours follow the theme like a style does.
 */
export function sliderColorProps(theme: AppTheme, disabled: boolean) {
  const fill = disabled ? theme.colors.actionDisabledFg : theme.colors.brand

  return {
    minimumTrackTintColor: fill,
    maximumTrackTintColor: trackColor(theme, disabled),
    thumbTintColor: fill,
  }
}
