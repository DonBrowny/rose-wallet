import { Text } from '@/ui/atoms/text/text'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type StepDotsSize } from './step-dots.styles'

export interface StepDotsProps {
  /** How many steps there are. */
  total: number
  /** The step the person is on, from 1. It and the steps before it are drawn done. */
  step: number
  /** Text under the bars, such as "Step 2 of 3 · Columns". Drawn in capitals. */
  label?: string
  /** regular (default, 3 high) or thin (2 high, onboarding). */
  size?: StepDotsSize
  /** The width of the row of bars, in dp; they share it. Defaults to the width of the parent. The label is not held to it. */
  width?: number
  /** Each bar gets `${testID}-bar-${index}`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/**
 * Where a person is in a flow of steps: a short bar per step, done ones in brand. With a label it is
 * the step indicator of the template builder.
 */
export function StepDots({ total, step, label, size = 'regular', width, testID, style }: StepDotsProps) {
  const count = Math.max(0, Math.floor(total))
  const bars = Array.from({ length: count }, (_, index) => index < step)

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={label ?? `Step ${step} of ${count}`}
      style={style}
    >
      <View
        testID={testID ? `${testID}-bars` : undefined}
        style={styles.bars(width)}
      >
        {bars.map((done, index) => (
          <View
            key={index}
            testID={testID ? `${testID}-bar-${index}` : undefined}
            style={styles.bar(done, size)}
          />
        ))}
      </View>
      {label ? (
        <Text
          variant='label'
          tone='subtle'
          style={styles.label}
        >
          {label}
        </Text>
      ) : null}
    </View>
  )
}
