import { Chip } from '@/ui/atoms/chip/chip'
import { Slider } from '@/ui/atoms/slider/slider'
import { Text } from '@/ui/atoms/text/text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import {
  BUDGET_INPUT_METRICS,
  BUDGET_PRESETS,
  BUDGET_RANGE,
  styles,
  type BudgetInputLayout,
} from './budget-input.styles'

export interface BudgetInputProps {
  /** The budget, in rupees. */
  value: number
  /** Called while the slider moves (once per step) and when a preset is tapped. */
  onValueChange: (value: number) => void
  /** The line under the amount, such as "≈ ₹1,935 a day across 31 days" (see `perDayHint`). */
  hint: string
  /** page (default) for onboarding, sheet for the edit budget sheet. */
  layout?: BudgetInputLayout
  /** The amounts offered as chips. Defaults to ₹40,000, ₹60,000, ₹85,000 and ₹1,20,000. */
  presets?: readonly number[]
  /** The slider's range and step. Default ₹10,000 to ₹2,00,000 in steps of ₹2,500. */
  minimumValue?: number
  maximumValue?: number
  step?: number
  /** What TalkBack calls the slider. Defaults to "Monthly budget". */
  accessibilityLabel?: string
  /** The slider gets `${testID}-slider`, a preset `${testID}-preset-60000`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Sets the monthly budget: a large amount, a line about what it means per day, a slider and a row of
 * preset amounts. The preset equal to the amount is selected.
 */
export function BudgetInput({
  value,
  onValueChange,
  hint,
  layout = 'page',
  presets = BUDGET_PRESETS,
  minimumValue = BUDGET_RANGE.minimumValue,
  maximumValue = BUDGET_RANGE.maximumValue,
  step = BUDGET_RANGE.step,
  accessibilityLabel = 'Monthly budget',
  testID,
  style,
}: BudgetInputProps) {
  const metrics = BUDGET_INPUT_METRICS[layout]

  return (
    <View
      testID={testID}
      style={[styles.container, style]}
    >
      {/* Read as one amount, not as "₹" and a number. */}
      <View
        accessible
        accessibilityLabel={rupees(value)}
        style={styles.amount(layout)}
      >
        <Text
          variant={metrics.currency}
          tone='subtle'
        >
          ₹
        </Text>
        <Text
          testID={testID ? `${testID}-amount` : undefined}
          variant={metrics.amount}
        >
          {Math.round(value).toLocaleString('en-IN')}
        </Text>
      </View>
      <Text
        variant='caption'
        tone={metrics.hintTone}
        tabular
        style={styles.hint(layout)}
      >
        {hint}
      </Text>
      <Slider
        testID={testID ? `${testID}-slider` : undefined}
        value={value}
        onValueChange={onValueChange}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        accessibilityLabel={accessibilityLabel}
        formatValue={rupees}
        style={styles.slider(layout)}
      />
      <View style={styles.presets}>
        {presets.map((preset) => (
          <Chip
            key={preset}
            testID={testID ? `${testID}-preset-${preset}` : undefined}
            label={rupees(preset)}
            size={metrics.chip}
            tabular
            selected={preset === value}
            onPress={() => onValueChange(preset)}
          />
        ))}
      </View>
    </View>
  )
}

/** "₹60,000": whole rupees, Indian grouping. */
function rupees(value: number): string {
  return formatCurrency(Math.round(value))
}

/** The onboarding line under the amount: "≈ ₹1,935 a day across 31 days". */
export function perDayHint(budget: number, daysInMonth: number): string {
  const days = Math.max(1, daysInMonth)
  return `≈ ${rupees(budget / days)} a day across ${days} ${days === 1 ? 'day' : 'days'}`
}
