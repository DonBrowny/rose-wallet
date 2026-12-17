import { useEffect } from 'react'
import {
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { THUMB_INSET, styles } from './slider.styles'

// TalkBack moves a slider with no step by a twentieth of its range at a time.
const DEFAULT_STEPS = 20

export interface SliderProps {
  value: number
  /** Called while the thumb moves (once per step), and on each TalkBack step. */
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
 * A slider: a 4 dp track in sliderTrack, the fill and a 20 dp thumb in brand. Drawn by the app, with
 * a pan gesture that runs on the UI thread, so the thumb stays under the finger. A touch anywhere on
 * the track moves the thumb there. For TalkBack the slider is one adjustable element: swiping up or
 * down moves it one step and reads the new value.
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
  // Where the thumb is, from 0 (minimumValue) to 1 (maximumValue), and how far its centre can travel.
  const fraction = useSharedValue(toFraction(value, minimumValue, maximumValue))
  const travel = useSharedValue(0)
  const dragging = useSharedValue(false)
  const lastValue = useSharedValue(value)

  // A new value from the caller moves the thumb, unless the user is dragging it.
  useEffect(() => {
    if (dragging.value) return
    fraction.value = toFraction(value, minimumValue, maximumValue)
    lastValue.value = value
  }, [value, minimumValue, maximumValue, dragging, fraction, lastValue])

  // Moves the thumb to a touch at x, snapped to the step, and reports a new value.
  function moveTo(x: number) {
    'worklet'
    if (travel.value <= 0) return
    const raw = minimumValue + clamp01((x - THUMB_INSET) / travel.value) * (maximumValue - minimumValue)
    const next = snap(raw, minimumValue, maximumValue, step)
    fraction.value = toFraction(next, minimumValue, maximumValue)
    if (next !== lastValue.value) {
      lastValue.value = next
      scheduleOnRN(onValueChange, next)
    }
  }

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .minDistance(0)
    .onBegin((event) => {
      dragging.value = true
      moveTo(event.x)
    })
    .onUpdate((event) => {
      moveTo(event.x)
    })
    // The finger can lift after a last move that no update reported: the thumb ends where it lifted.
    .onEnd((event) => {
      moveTo(event.x)
    })
    .onFinalize(() => {
      dragging.value = false
      if (onSlidingComplete) scheduleOnRN(onSlidingComplete, lastValue.value)
    })
    .withTestId(`${testID ?? 'slider'}-pan`)

  const fillStyle = useAnimatedStyle(() => ({ width: THUMB_INSET + fraction.value * travel.value }))
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: fraction.value * travel.value }] }))

  function handleLayout(event: LayoutChangeEvent) {
    travel.value = Math.max(0, event.nativeEvent.layout.width - 2 * THUMB_INSET)
  }

  const accessibilityStep = step > 0 ? step : (maximumValue - minimumValue) / DEFAULT_STEPS

  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    if (disabled) return

    const direction = event.nativeEvent.actionName === 'increment' ? 1 : -1
    const next = clamp(value + direction * accessibilityStep, minimumValue, maximumValue)
    if (next === value) return

    onValueChange(next)
    onSlidingComplete?.(next)
  }

  return (
    <GestureDetector gesture={pan}>
      <View
        testID={testID}
        accessible
        accessibilityRole='adjustable'
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        accessibilityValue={{ min: minimumValue, max: maximumValue, now: value, text: formatValue(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={handleAccessibilityAction}
        onLayout={handleLayout}
        style={[styles.container, style]}
      >
        <View style={styles.track(disabled)}>
          <Animated.View style={[styles.fill(disabled), fillStyle]} />
        </View>
        <Animated.View style={[styles.thumb(disabled), thumbStyle]} />
      </View>
    </GestureDetector>
  )
}

function clamp(value: number, min: number, max: number): number {
  'worklet'
  return Math.min(max, Math.max(min, value))
}

function clamp01(value: number): number {
  'worklet'
  return clamp(value, 0, 1)
}

function toFraction(value: number, min: number, max: number): number {
  'worklet'
  return max > min ? clamp01((value - min) / (max - min)) : 0
}

/** Rounds to the nearest step from the minimum, inside the range. Step 0 keeps the value. */
function snap(value: number, min: number, max: number, step: number): number {
  'worklet'
  if (step <= 0) return clamp(value, min, max)
  return clamp(min + Math.round((value - min) / step) * step, min, max)
}
