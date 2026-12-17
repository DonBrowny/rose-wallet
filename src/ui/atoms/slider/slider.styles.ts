import { StyleSheet } from 'react-native-unistyles'

// Sizes from 02-Onboarding-budget and 06-Home-budget-sheet (RESPONSE-contrast.md): a 4 track with
// round ends and a 20 thumb. The slider is 44 high, so the whole height takes touches.
export const SLIDER_HEIGHT = 44
export const TRACK_HEIGHT = 4
export const THUMB_SIZE = 20

// The thumb's centre travels from half a thumb in from each end, so the thumb never sticks out of
// the slider. The fill runs from the start of the track to the thumb's centre.
export const THUMB_INSET = THUMB_SIZE / 2

export const styles = StyleSheet.create((theme) => ({
  container: {
    alignSelf: 'stretch',
    height: SLIDER_HEIGHT,
    justifyContent: 'center',
  },
  // The empty track: sliderTrack (3:1 or more against the screen). Disabled, lineDefault, so the
  // grey disabled fill still stands out from it.
  track: (disabled: boolean) => ({
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'hidden',
    backgroundColor: disabled ? theme.colors.lineDefault : theme.colors.sliderTrack,
  }),
  // The filled part. Its width follows the thumb (an animated style).
  fill: (disabled: boolean) => ({
    height: TRACK_HEIGHT,
    backgroundColor: disabled ? theme.colors.actionDisabledFg : theme.colors.brand,
  }),
  // The thumb sits at the start; an animated translateX moves it.
  thumb: (disabled: boolean) => ({
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: disabled ? theme.colors.actionDisabledFg : theme.colors.brand,
  }),
}))
