import CommunitySlider from '@react-native-community/slider'
import { useState } from 'react'
import { View, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import { sliderColorProps, styles } from './slider.styles'

// The native slider takes its colours as props. withUnistyles maps them from the theme and updates
// them when the theme changes. One mapping each for enabled and disabled.
const ThemedSlider = withUnistyles(CommunitySlider, (theme) => sliderColorProps(theme, false))
const DisabledSlider = withUnistyles(CommunitySlider, (theme) => sliderColorProps(theme, true))

// TalkBack moves a slider with no step by a twentieth of its range at a time.
const DEFAULT_STEPS = 20

export interface SliderProps {
  value: number
  /** Called while the thumb moves, and on each TalkBack step. */
  onValueChange: (value: number) => void
  /** Called when the thumb is let go, and on each TalkBack step. */
  onSlidingComplete?: (value: number) => void
  minimumValue: number
  maximumValue: number
  /** The values snap to this step. TalkBack moves one step at a time. 0 for no step. */
  step?: number
  /** What the slider sets, read by TalkBack: "Monthly budget". */
  accessibilityLabel: string
  /** How TalkBack reads a value: `(value) => '₹60,000'`. Defaults to the number. */
  formatValue?: (value: number) => string
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A slider: the fill and thumb in brand on a sliderTrack track. Android's own SeekBar draws it
 * (@react-native-community/slider). For TalkBack the slider is one adjustable element: swiping up
 * or down moves it one step and reads the new value.
 */
export function Slider({
  value,
  onValueChange,
  onSlidingComplete,
  minimumValue,
  maximumValue,
  step = 0,
  accessibilityLabel,
  formatValue = String,
  disabled = false,
  style,
  testID,
}: SliderProps) {
  // While the thumb moves, the drawn fill follows the thumb, even if the caller only updates `value`
  // when the thumb is let go.
  const [movingValue, setMovingValue] = useState<number | null>(null)
  const shownValue = movingValue ?? value
  const fraction =
    maximumValue > minimumValue
      ? (clamp(shownValue, minimumValue, maximumValue) - minimumValue) / (maximumValue - minimumValue)
      : 0

  const NativeSlider = disabled ? DisabledSlider : ThemedSlider
  const accessibilityStep = step > 0 ? step : (maximumValue - minimumValue) / DEFAULT_STEPS

  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    if (disabled) return

    const direction = event.nativeEvent.actionName === 'increment' ? 1 : -1
    const next = clamp(value + direction * accessibilityStep, minimumValue, maximumValue)
    if (next === value) return

    onValueChange(next)
    onSlidingComplete?.(next)
  }

  function handleValueChange(next: number) {
    setMovingValue(next)
    onValueChange(next)
  }

  function handleSlidingComplete(next: number) {
    setMovingValue(null)
    onSlidingComplete?.(next)
  }

  return (
    // TalkBack reads and moves the wrapper, which reports the value as the caller formats it. The
    // native slider inside is hidden from TalkBack, so it is not read twice.
    <View
      testID={testID}
      accessible
      accessibilityRole='adjustable'
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      accessibilityValue={{ min: minimumValue, max: maximumValue, now: value, text: formatValue(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={handleAccessibilityAction}
      style={[styles.container, style]}
    >
      <View style={styles.track(disabled)}>
        <View style={styles.fill(disabled, fraction)} />
      </View>
      {/* Disabled, the SeekBar stays enabled and the View around it stops the touches: Android's
          disabled SeekBar hides the fill and draws a hollow thumb, so the slider draws its own
          disabled look. The SeekBar ignores pointerEvents set on itself. */}
      <View pointerEvents={disabled ? 'none' : 'auto'}>
        <NativeSlider
          importantForAccessibility='no-hide-descendants'
          value={value}
          onValueChange={handleValueChange}
          onSlidingComplete={handleSlidingComplete}
          minimumValue={minimumValue}
          maximumValue={maximumValue}
          step={step}
          style={styles.slider}
        />
      </View>
    </View>
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
