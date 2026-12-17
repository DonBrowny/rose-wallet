import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// The screens draw the browser's own range input in brand (02-Onboarding-budget, 06-Home-budget-sheet),
// so the slider is Android's own SeekBar, coloured from the theme. 44 high: the touch target.
export const SLIDER_HEIGHT = 44

export const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
  },
  slider: {
    height: SLIDER_HEIGHT,
  },
})

/**
 * The slider takes its colours as props, not styles: the fill and thumb in brand, the empty track in
 * gaugeTrack. Disabled, the fill and thumb take the disabled foreground. Slider passes this to
 * withUnistyles, so the colours follow the theme like a style does.
 */
export function sliderColorProps(theme: AppTheme, disabled: boolean) {
  const fill = disabled ? theme.colors.actionDisabledFg : theme.colors.brand

  return {
    minimumTrackTintColor: fill,
    maximumTrackTintColor: theme.colors.gaugeTrack,
    thumbTintColor: fill,
  }
}
