import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { BudgetInput, perDayHint, type BudgetInputProps } from './budget-input'
import { BUDGET_PRESETS, BUDGET_RANGE } from './budget-input.styles'
import * as stories from './budget-input.stories'

const { Playground, Page, Sheet, Presets, Ends } = composeStories(stories)

const colors = light.colors

function renderInput(props: Partial<BudgetInputProps> = {}) {
  const onValueChange = jest.fn()
  render(
    <BudgetInput
      testID='budget'
      value={60000}
      hint='≈ ₹1,935 a day across 31 days'
      onValueChange={onValueChange}
      {...props}
    />
  )
  return { onValueChange }
}

function styleOf(text: string) {
  return StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)
}

describe('BudgetInput', () => {
  it('shows the amount with Indian grouping, the line under it, and the presets', () => {
    renderInput()

    expect(screen.getByText('60,000', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('≈ ₹1,935 a day across 31 days')).toBeTruthy()
    expect(
      BUDGET_PRESETS.map((preset) => screen.getByRole('button', { name: `₹${preset.toLocaleString('en-IN')}` }))
    ).toHaveLength(4)
    expect(screen.getByRole('button', { name: '₹1,20,000' })).toBeTruthy()
  })

  it('reads the amount to TalkBack as one', () => {
    renderInput({ value: 72500 })

    expect(screen.getByLabelText('₹72,500').props.accessible).toBe(true)
  })

  it('draws the page layout in amountXl with the rupee sign in headingLg, and the line in textSubtle', () => {
    renderInput()

    expect(styleOf('60,000')).toMatchObject({ fontSize: typography.amountXl.fontSize, color: colors.textPrimary })
    expect(styleOf('₹')).toMatchObject({ fontSize: typography.headingLg.fontSize, color: colors.textSubtle })
    expect(styleOf('≈ ₹1,935 a day across 31 days')).toMatchObject({
      fontSize: typography.caption.fontSize,
      color: colors.textSubtle,
      marginBottom: 14,
    })
  })

  it('draws the sheet layout in amountLg with the rupee sign in headingMd, and the line in textMuted', () => {
    renderInput({ layout: 'sheet', hint: '₹1,660 a day for the next 13 days' })

    expect(styleOf('60,000').fontSize).toBe(typography.amountLg.fontSize)
    expect(styleOf('₹').fontSize).toBe(typography.headingMd.fontSize)
    expect(styleOf('₹1,660 a day for the next 13 days')).toMatchObject({
      color: colors.textMuted,
      marginTop: 10,
      marginBottom: 8,
    })
  })

  // User decision (2026-12-18): the sheet's presets are larger than onboarding's, as 06 and 02 draw them.
  it.each([
    ['page', 31, 13],
    ['sheet', 38, 14],
  ] as const)('draws the %s presets %i high with %i at the sides', (layout, height, padding) => {
    renderInput({ layout })
    const chip = StyleSheet.flatten(screen.getByTestId('budget-preset-40000').props.style)

    expect(chip).toMatchObject({ minHeight: height, paddingStart: padding, paddingEnd: padding })
  })

  it('selects the preset equal to the amount', () => {
    renderInput()

    expect(screen.getByRole('button', { name: '₹60,000' }).props.accessibilityState.selected).toBe(true)
    expect(screen.getByRole('button', { name: '₹40,000' }).props.accessibilityState.selected).toBe(false)
  })

  it('selects no preset when the amount is between two', () => {
    renderInput({ value: 72500 })

    expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityState.selected)).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  it('sets the amount of a tapped preset', () => {
    const { onValueChange } = renderInput()

    fireEvent.press(screen.getByRole('button', { name: '₹85,000' }))

    expect(onValueChange).toHaveBeenCalledWith(85000)
  })

  it('takes presets of its own', () => {
    renderInput({ presets: [25000, 50000] })

    expect(screen.getAllByRole('button').map((chip) => chip.props.accessibilityLabel)).toEqual(['₹25,000', '₹50,000'])
  })

  it('has a budget slider from ₹10,000 to ₹2,00,000 in steps of ₹2,500 that TalkBack reads in rupees', () => {
    renderInput()
    const slider = screen.getByRole('adjustable')

    expect(slider.props.accessibilityLabel).toBe('Monthly budget')
    expect(slider.props.accessibilityValue).toEqual({
      min: BUDGET_RANGE.minimumValue,
      max: BUDGET_RANGE.maximumValue,
      now: 60000,
      text: '₹60,000',
    })
  })

  it('moves the amount with the slider, a step at a time', () => {
    const { onValueChange } = renderInput()
    const slider = screen.getByRole('adjustable')

    fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })

    expect(onValueChange).toHaveBeenCalledWith(62500)
  })

  it('sets the amount where the slider is dragged to', async () => {
    const { onValueChange } = renderInput()
    // 320 wide: the thumb's centre travels 300, from 10 to 310.
    fireEvent(screen.getByRole('adjustable'), 'layout', {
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

  it('gives the slider the margins the screens draw round a 28 high slider', () => {
    renderInput()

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
  ])('renders the %s story', (_, Story) => {
    render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })

  it('updates the story as a preset is tapped', () => {
    render(<Page />)

    fireEvent.press(screen.getByRole('button', { name: '₹85,000' }))

    expect(screen.getByText('85,000', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('≈ ₹2,742 a day across 31 days')).toBeTruthy()
  })
})
