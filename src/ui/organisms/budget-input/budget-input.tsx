import { Chip } from '@/ui/atoms/chip/chip'
import { Slider } from '@/ui/atoms/slider/slider'
import { Text } from '@/ui/atoms/text/text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { measureNow } from '@/utils/layout/measure-now'
import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import {
  BUDGET_INPUT_METRICS,
  BUDGET_PRESETS,
  BUDGET_RANGE,
  PRESET_COLUMNS,
  presetLayout,
  presetRows,
  styles,
  type BudgetInputLayout,
} from './budget-input.styles'

type ViewRef = ComponentRef<typeof View>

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
  /**
   * The slider gets `${testID}-slider`, a preset `${testID}-preset-60000`, the presets' box
   * `${testID}-presets`, its rows `${testID}-presets-row-0`… and the hidden copy measured for their
   * layout `${testID}-presets-measure` (a chip in it `${testID}-presets-measure-60000`).
   */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Sets the monthly budget: a large amount, a line about what it means per day, a slider and the
 * preset amounts. The preset equal to the amount is selected. The presets are one row when they fit,
 * otherwise two columns of equal width (see `presetLayout`).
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
  // Measured, not guessed: the room the presets have, and each chip's own width (by amount).
  const [rowWidth, setRowWidth] = useState(0)
  const [chipWidths, setChipWidths] = useState<Record<number, number>>({})
  const place = presetLayout(
    rowWidth,
    presets.map((preset) => chipWidths[preset])
  )
  const shown = place !== 'unmeasured'
  const presetsRef = useRef<ViewRef>(null)
  const measureRefs = useRef(new Map<number, ViewRef>())

  // Measured before the first frame is drawn, so the presets show at once in the right layout instead
  // of being hidden for a frame until onLayout. onLayout then follows later changes (theme fonts, width).
  useLayoutEffect(() => {
    measureNow(presetsRef.current, (box) => setRowWidth(box.width))
    measureRefs.current.forEach((view, preset) =>
      measureNow(view, (box) => setChipWidths((current) => withWidth(current, preset, box.width)))
    )
  }, [])

  function measureChip(preset: number, event: LayoutChangeEvent) {
    const { width } = event.nativeEvent.layout
    setChipWidths((current) => withWidth(current, preset, width))
  }

  function presetChip(preset: number, stretch: boolean) {
    return (
      <Chip
        key={preset}
        testID={testID ? `${testID}-preset-${preset}` : undefined}
        label={rupees(preset)}
        size='preset'
        tabular
        stretch={stretch}
        selected={preset === value}
        onPress={() => onValueChange(preset)}
      />
    )
  }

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
      <View
        ref={presetsRef}
        testID={testID ? `${testID}-presets` : undefined}
        style={styles.presets(shown)}
        // Not shown yet, so neither read nor tapped.
        importantForAccessibility={shown ? undefined : 'no-hide-descendants'}
        pointerEvents={shown ? undefined : 'none'}
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
      >
        {place === 'grid' ? (
          // Row by row, so TalkBack reads the amounts in the same order as in one row.
          presetRows(presets).map((row, rowIndex) => (
            <View
              key={row.join()}
              testID={testID ? `${testID}-presets-row-${rowIndex}` : undefined}
              style={styles.presetRow}
            >
              {row.map((preset) => (
                <View
                  key={preset}
                  testID={testID ? `${testID}-presets-cell-${preset}` : undefined}
                  style={styles.presetCell}
                >
                  {presetChip(preset, true)}
                </View>
              ))}
              {/* A short last row keeps its chips the width of the others. */}
              {Array.from({ length: PRESET_COLUMNS - row.length }, (_, index) => (
                <View
                  key={`empty-${index}`}
                  testID={testID ? `${testID}-presets-cell-empty` : undefined}
                  style={styles.presetCell}
                />
              ))}
            </View>
          ))
        ) : (
          <View
            testID={testID ? `${testID}-presets-row-0` : undefined}
            style={styles.presetRow}
          >
            {presets.map((preset) => presetChip(preset, false))}
          </View>
        )}
        {/* The chips at their own widths, never seen, read or tapped: measured to choose the layout. */}
        <View
          testID={testID ? `${testID}-presets-measure` : undefined}
          style={styles.presetMeasure}
          importantForAccessibility='no-hide-descendants'
          accessibilityElementsHidden
          pointerEvents='none'
        >
          {presets.map((preset) => (
            <View
              key={preset}
              ref={(view) => {
                if (view) measureRefs.current.set(preset, view)
                else measureRefs.current.delete(preset)
              }}
              testID={testID ? `${testID}-presets-measure-${preset}` : undefined}
              style={styles.presetMeasureItem}
              onLayout={(event) => measureChip(preset, event)}
            >
              <Chip
                label={rupees(preset)}
                size='preset'
                tabular
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

/** The chips' widths with one chip's width set: the same object when it is unchanged. */
function withWidth(widths: Record<number, number>, preset: number, width: number): Record<number, number> {
  return widths[preset] === width ? widths : { ...widths, [preset]: width }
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
