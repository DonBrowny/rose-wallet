import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render as renderTree, screen, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { BudgetInput, perDayHint, type BudgetInputProps } from './budget-input'
import { BUDGET_PRESETS, BUDGET_RANGE, PRESET_GAP, presetLayout, presetRows } from './budget-input.styles'
import * as stories from './budget-input.stories'

const { Playground, Page, Sheet, Presets, Ends, Narrow, OneRow } = composeStories(stories)

// Gesture Handler 3's GestureDetector throws, in Jest too, unless GestureHandlerRootView is around it. In the app
// the root layout has one; here each rendered tree gets its own.
function render(element: ReactElement) {
  return renderTree(element, { wrapper: GestureHandlerRootView })
}

const colors = light.colors

// The presets' own widths, about as the device draws them in meta: 80 + 80 + 80 + 92 and three 8 dp
// gaps make 356 dp.
const CHIP_WIDTHS: Record<number, number> = { 40000: 80, 60000: 80, 85000: 80, 120000: 92 }
const ONE_ROW = 356
// The sheet's room on a 412 dp screen, and a box narrower than any phone's.
const WIDE = 372
const NARROW = 300

function layout(width: number) {
  return { nativeEvent: { layout: { x: 0, y: 0, width, height: 38 } } }
}

/** Fires the layout events BudgetInput measures: the presets' box and each chip at its own width. */
async function measurePresets(rowWidth: number, widths: Record<number, number> = CHIP_WIDTHS, testID = 'budget') {
  await fireEvent(screen.getByTestId(`${testID}-presets`, { includeHiddenElements: true }), 'layout', layout(rowWidth))
  for (const [preset, width] of Object.entries(widths)) {
    await measureChip(Number(preset), width, testID)
  }
}

async function measureChip(preset: number, width: number, testID = 'budget') {
  await fireEvent(
    screen.getByTestId(`${testID}-presets-measure-${preset}`, { includeHiddenElements: true }),
    'layout',
    layout(width)
  )
}

async function renderInput(props: Partial<BudgetInputProps> = {}, rowWidth: number | null = WIDE) {
  const onValueChange = jest.fn()
  await render(
    <BudgetInput
      testID='budget'
      value={60000}
      hint='≈ ₹1,935 a day across 31 days'
      onValueChange={onValueChange}
      {...props}
    />
  )
  if (rowWidth != null) {
    const presets = props.presets ?? BUDGET_PRESETS
    await measurePresets(rowWidth, Object.fromEntries(presets.map((preset) => [preset, CHIP_WIDTHS[preset] ?? 80])))
  }
  return { onValueChange }
}

/** How many presets each row shows, top to bottom: [4] for one row, [2, 2] for the grid. */
function rowCounts(testID = 'budget') {
  const counts: number[] = []
  for (let index = 0; ; index++) {
    const row = screen.queryByTestId(`${testID}-presets-row-${index}`, { includeHiddenElements: true })
    if (row == null) return counts
    counts.push(within(row).queryAllByRole('button', { includeHiddenElements: true }).length)
  }
}

// Jest's View and Text share one mock `measure`, which never answers. With the New Architecture,
// `measure` answers at once in a layout effect: this makes it answer at once with the width given for
// the view's testID, and returns a function that stops it.
const nativeMethods = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default as {
  measure: jest.Mock
}

function answerMeasureAtOnce(widths: Record<string, number>) {
  nativeMethods.measure.mockImplementation(function (
    this: { props: { testID?: string } },
    callback: (...box: number[]) => void
  ) {
    const width = widths[this.props.testID ?? '']
    if (width != null) callback(0, 0, width, 38, 0, 0)
  })
  return () => nativeMethods.measure.mockReset()
}

function measuredAtOnce(rowWidth: number) {
  return Object.fromEntries([
    ['budget-presets', rowWidth],
    ...Object.entries(CHIP_WIDTHS).map(([preset, width]) => [`budget-presets-measure-${preset}`, width]),
  ])
}

function presetsBox() {
  return screen.getByTestId('budget-presets', { includeHiddenElements: true })
}

function chipStyle(preset: number) {
  return StyleSheet.flatten(screen.getByTestId(`budget-preset-${preset}`, { includeHiddenElements: true }).props.style)
}

function styleOf(text: string) {
  return StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)
}

describe('BudgetInput', () => {
  it('shows the amount with Indian grouping, the line under it, and the presets', async () => {
    await renderInput()

    expect(screen.getByText('60,000', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('≈ ₹1,935 a day across 31 days')).toBeTruthy()
    expect(
      BUDGET_PRESETS.map((preset) => screen.getByRole('button', { name: `₹${preset.toLocaleString('en-IN')}` }))
    ).toHaveLength(4)
    expect(screen.getByRole('button', { name: '₹1,20,000' })).toBeTruthy()
  })

  it('reads the amount to TalkBack as one', async () => {
    await renderInput({ value: 72500 })

    expect(screen.getByLabelText('₹72,500').props.accessible).toBe(true)
  })

  it('draws the page layout in amountXl with the rupee sign in headingLg, and the line in textSubtle', async () => {
    await renderInput()

    expect(styleOf('60,000')).toMatchObject({ fontSize: typography.amountXl.fontSize, color: colors.textPrimary })
    expect(styleOf('₹')).toMatchObject({ fontSize: typography.headingLg.fontSize, color: colors.textSubtle })
    expect(styleOf('≈ ₹1,935 a day across 31 days')).toMatchObject({
      fontSize: typography.caption.fontSize,
      color: colors.textSubtle,
      marginBottom: 14,
    })
  })

  it('draws the sheet layout in amountLg with the rupee sign in headingMd, and the line in textMuted', async () => {
    await renderInput({ layout: 'sheet', hint: '₹1,660 a day for the next 13 days' })

    expect(styleOf('60,000').fontSize).toBe(typography.amountLg.fontSize)
    expect(styleOf('₹').fontSize).toBe(typography.headingMd.fontSize)
    expect(styleOf('₹1,660 a day for the next 13 days')).toMatchObject({
      color: colors.textMuted,
      marginTop: 10,
      marginBottom: 8,
    })
  })

  // Design decision of 2026-12-18 (DESIGN-TODO item 9): the same presets on 02 and 06, 38 high, 12 at
  // the sides, in meta.
  it.each(['page', 'sheet'] as const)('draws the %s presets 38 high, 12 at the sides, in meta', async (layout) => {
    await renderInput({ layout })

    expect(chipStyle(40000)).toMatchObject({ minHeight: 38, paddingStart: 12, paddingEnd: 12 })
    const label = within(screen.getByTestId('budget-preset-40000')).getByText('₹40,000')
    expect(StyleSheet.flatten(label.props.style).fontSize).toBe(typography.meta.fontSize)
  })

  it('selects the preset equal to the amount', async () => {
    await renderInput()

    expect(screen.getByRole('button', { name: '₹60,000' }).props.accessibilityState.selected).toBe(true)
    expect(screen.getByRole('button', { name: '₹40,000' }).props.accessibilityState.selected).toBe(false)
  })

  it('selects no preset when the amount is between two', async () => {
    await renderInput({ value: 72500 })

    expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityState.selected)).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  it('sets the amount of a tapped preset', async () => {
    const { onValueChange } = await renderInput()

    await fireEvent.press(screen.getByRole('button', { name: '₹85,000' }))

    expect(onValueChange).toHaveBeenCalledWith(85000)
  })

  it('takes presets of its own', async () => {
    await renderInput({ presets: [25000, 50000] })

    expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityLabel)).toEqual(['₹25,000', '₹50,000'])
  })

  it('has a budget slider from ₹10,000 to ₹2,00,000 in steps of ₹2,500 that TalkBack reads in rupees', async () => {
    await renderInput()
    const slider = screen.getByRole('adjustable')

    expect(slider.props.accessibilityLabel).toBe('Monthly budget')
    expect(slider.props.accessibilityValue).toEqual({
      min: BUDGET_RANGE.minimumValue,
      max: BUDGET_RANGE.maximumValue,
      now: 60000,
      text: '₹60,000',
    })
  })

  it('moves the amount with the slider, a step at a time', async () => {
    const { onValueChange } = await renderInput()
    const slider = screen.getByRole('adjustable')

    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

    expect(onValueChange).toHaveBeenCalledWith(62500)
  })

  it('sets the amount where the slider is dragged to', async () => {
    const { onValueChange } = await renderInput()
    // 320 wide: the thumb's centre travels 300, from 10 to 310.
    await fireEvent(screen.getByRole('adjustable'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 44 } },
    })

    await act(async () => {
      fireGestureHandler(getByGestureTestId('budget-slider-pan'), [
        { state: State.BEGAN, x: 160 },
        { state: State.ACTIVE, x: 160 },
        { state: State.END, x: 160 },
      ])
    })

    expect(onValueChange).toHaveBeenLastCalledWith(105000)
  })

  it('gives the slider the margins the screens draw round a 28 high slider', async () => {
    await renderInput()

    expect(StyleSheet.flatten(screen.getByRole('adjustable').props.style).marginBottom).toBe(10)
  })

  it.each([
    [60000, 31, '≈ ₹1,935 a day across 31 days'],
    [40000, 30, '≈ ₹1,333 a day across 30 days'],
    [1000, 1, '≈ ₹1,000 a day across 1 day'],
  ])('writes the onboarding line for ₹%d over %d days', (budget, days, line) => {
    expect(perDayHint(budget, days)).toBe(line)
  })

  it.each([
    ['Playground', Playground],
    ['Page', Page],
    ['Sheet', Sheet],
    ['Presets', Presets],
    ['Ends', Ends],
    ['Narrow', Narrow],
    ['OneRow', OneRow],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })

  it('updates the story as a preset is tapped', async () => {
    await render(<Page />)
    await measurePresets(WIDE, CHIP_WIDTHS, 'budget-input')

    await fireEvent.press(screen.getByRole('button', { name: '₹85,000' }))

    expect(screen.getByText('85,000', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('≈ ₹2,742 a day across 31 days')).toBeTruthy()
  })

  describe('preset layout', () => {
    it('is hidden, unread and untouchable until the box and every chip are measured', async () => {
      await renderInput({}, null)

      expect(StyleSheet.flatten(presetsBox().props.style).opacity).toBe(0)
      expect(presetsBox().props.importantForAccessibility).toBe('no-hide-descendants')
      expect(presetsBox().props.pointerEvents).toBe('none')
      expect(screen.queryAllByRole('button')).toHaveLength(0)

      await fireEvent(presetsBox(), 'layout', layout(WIDE))
      await measureChip(40000, 80)
      await measureChip(60000, 80)
      await measureChip(85000, 80)
      expect(StyleSheet.flatten(presetsBox().props.style).opacity).toBe(0)

      await measureChip(120000, 92)
      expect(StyleSheet.flatten(presetsBox().props.style).opacity).toBe(1)
      expect(presetsBox().props.importantForAccessibility).toBeUndefined()
      expect(presetsBox().props.pointerEvents).toBeUndefined()
    })

    // On the device, the presets were hidden for one frame on every mount (a cold open, a theme switch)
    // until onLayout arrived. Measured in a layout effect, they show at once in their layout.
    it.each([
      [WIDE, [4]],
      [NARROW, [2, 2]],
    ])('shows the presets on the first render where measure answers at once (%i dp)', async (width, rows) => {
      const stop = answerMeasureAtOnce(measuredAtOnce(width))
      try {
        await renderInput({}, null)

        expect(StyleSheet.flatten(presetsBox().props.style).opacity).toBe(1)
        expect(presetsBox().props.importantForAccessibility).toBeUndefined()
        expect(presetsBox().props.pointerEvents).toBeUndefined()
        expect(rowCounts()).toEqual(rows)
      } finally {
        stop()
      }
    })

    it('shows one row at the chips own widths when they fit', async () => {
      await renderInput({}, WIDE)

      expect(rowCounts()).toEqual([4])
      expect(chipStyle(120000)).toMatchObject({ alignSelf: 'flex-start' })
      expect(StyleSheet.flatten(screen.getByTestId('budget-presets-row-0').props.style).flexWrap).toBe('nowrap')
    })

    it('shows one row when the chips fit exactly', async () => {
      await renderInput({}, ONE_ROW)

      expect(rowCounts()).toEqual([4])
    })

    it('shows two rows of two when the chips do not fit in one row', async () => {
      await renderInput({}, NARROW)

      expect(rowCounts()).toEqual([2, 2])
      expect(StyleSheet.flatten(presetsBox().props.style)).toMatchObject({ opacity: 1, gap: PRESET_GAP })
    })

    // 260 has room for three (80 + 80 + 80 and two gaps make 256), 355 for not quite four.
    it.each([200, 256, 260, 300, 340, ONE_ROW - 1, ONE_ROW, WIDE, 412])(
      'never lays out a 3 + 1 row in %i dp',
      async (width) => {
        await renderInput({}, width)

        expect([[4], [2, 2]]).toContainEqual(rowCounts())
        expect(rowCounts()).toEqual(width >= ONE_ROW ? [4] : [2, 2])
      }
    )

    it('gives every chip of the grid the same width', async () => {
      await renderInput({}, NARROW)

      const cells = BUDGET_PRESETS.map((preset) =>
        StyleSheet.flatten(screen.getByTestId(`budget-presets-cell-${preset}`).props.style)
      )
      // flex 1: every cell of a row gets the same share of it, whatever the chip's own width.
      expect(cells.every((cell) => cell.flex === 1 && cell.width == null)).toBe(true)
      expect(BUDGET_PRESETS.map((preset) => chipStyle(preset).alignSelf)).toEqual([
        'stretch',
        'stretch',
        'stretch',
        'stretch',
      ])
      expect(StyleSheet.flatten(screen.getByTestId('budget-presets-row-1').props.style).gap).toBe(PRESET_GAP)
    })

    it('keeps the chips of a short last row the width of the others', async () => {
      await renderInput({ presets: [40000, 60000, 85000] }, 200)

      expect(rowCounts()).toEqual([2, 1])
      expect(StyleSheet.flatten(screen.getByTestId('budget-presets-cell-empty').props.style).flex).toBe(1)
    })

    it('decides again when the room changes, and stays shown', async () => {
      await renderInput({}, WIDE)
      expect(rowCounts()).toEqual([4])

      await fireEvent(presetsBox(), 'layout', layout(NARROW))
      expect(rowCounts()).toEqual([2, 2])
      expect(StyleSheet.flatten(presetsBox().props.style).opacity).toBe(1)

      await fireEvent(presetsBox(), 'layout', layout(WIDE))
      expect(rowCounts()).toEqual([4])
    })

    // Another theme's body font draws the same amounts wider: the hidden copy reports the new widths.
    it('decides again when the chips change width, as with another theme font', async () => {
      await renderInput({}, WIDE)
      expect(rowCounts()).toEqual([4])

      await measurePresets(WIDE, { 40000: 86, 60000: 86, 85000: 86, 120000: 99 })
      expect(rowCounts()).toEqual([2, 2])

      await measurePresets(WIDE, CHIP_WIDTHS)
      expect(rowCounts()).toEqual([4])
    })

    it('keeps the order, selection and taps in the grid', async () => {
      const { onValueChange } = await renderInput({}, NARROW)

      expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityLabel)).toEqual([
        '₹40,000',
        '₹60,000',
        '₹85,000',
        '₹1,20,000',
      ])
      expect(screen.getByRole('button', { name: '₹60,000' })).toBeSelected()
      await fireEvent.press(screen.getByRole('button', { name: '₹1,20,000' }))
      expect(onValueChange).toHaveBeenCalledWith(120000)
    })

    it('never lets TalkBack read or a tap reach the hidden copy it measures', async () => {
      await renderInput({}, WIDE)
      const copy = screen.getByTestId('budget-presets-measure', { includeHiddenElements: true })

      expect(copy.props.importantForAccessibility).toBe('no-hide-descendants')
      expect(copy.props.pointerEvents).toBe('none')
      expect(StyleSheet.flatten(copy.props.style)).toMatchObject({ position: 'absolute', opacity: 0 })
      expect(screen.getAllByRole('button')).toHaveLength(4)
    })

    it('chooses with presetLayout: unmeasured, row or grid', () => {
      expect(presetLayout(0, [80, 80, 80, 92])).toBe('unmeasured')
      expect(presetLayout(WIDE, [80, 80, undefined, 92])).toBe('unmeasured')
      expect(presetLayout(WIDE, [80, 80, 0, 92])).toBe('unmeasured')
      expect(presetLayout(WIDE, [])).toBe('unmeasured')
      expect(presetLayout(ONE_ROW, [80, 80, 80, 92])).toBe('row')
      expect(presetLayout(ONE_ROW - 1, [80, 80, 80, 92])).toBe('grid')
    })

    it('splits the presets into rows of two', () => {
      expect(presetRows([1, 2, 3, 4])).toEqual([
        [1, 2],
        [3, 4],
      ])
      expect(presetRows([1, 2, 3])).toEqual([[1, 2], [3]])
    })
  })
})
