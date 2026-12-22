import { CATEGORIES } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Chip } from './chip'
import * as stories from './chip.stories'
import { CHIP_METRICS, MIN_TOUCH_TARGET, type ChipSize } from './chip.styles'

const { Playground, Category, Letter, Filter, AmountPreset, AddYourOwn, New, Pressed, Disabled, Selection } =
  composeStories(stories)

const theme = light

function chipStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

function labelStyle(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style)
}

function iconStroke(testID: string) {
  return screen.getAllByTestId(testID, { includeHiddenElements: true })[0].props.stroke
}

describe('Chip', () => {
  it('draws an unselected m chip: 38 high, a lineStrong edge, no fill, the label in textMuted', async () => {
    await render(<Chip label='Transport' />)

    expect(chipStyle('Transport')).toMatchObject({
      minHeight: 38,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.colors.lineStrong,
      backgroundColor: undefined,
      borderRadius: theme.radius.chip,
    })
    expect(labelStyle('Transport')).toMatchObject({
      color: theme.colors.textMuted,
      fontSize: typography.caption.fontSize,
    })
  })

  it('draws a selected chip in surfaceSelected with a brandEdge border and brandOnSelected text and icon', async () => {
    await render(
      <Chip
        testID='chip'
        label='Food & dining'
        icon={CATEGORIES.food.icon}
        selected
      />
    )

    expect(chipStyle('Food & dining')).toMatchObject({
      backgroundColor: theme.colors.surfaceSelected,
      borderColor: theme.colors.brandEdge,
    })
    expect(labelStyle('Food & dining').color).toBe(theme.colors.brandOnSelected)
    expect(iconStroke('chip-icon')).toBe(theme.colors.brandOnSelected)
  })

  it('draws a category icon in the label colour, never in a category colour', async () => {
    await render(
      <Chip
        testID='chip'
        label='Food & dining'
        icon={CATEGORIES.food.icon}
      />
    )

    expect(iconStroke('chip-icon')).toBe(theme.colors.textMuted)
    expect(theme.categories.map((slot) => slot.icon)).not.toContain(iconStroke('chip-icon'))
  })

  it('draws the letter of a category with no icon, in the colours of its slot', async () => {
    await render(
      <Chip
        testID='chip'
        label='Pets'
        letter={{ kind: 'letter', letter: 'P', slot: 6 }}
      />
    )

    const hidden = { includeHiddenElements: true }
    expect(screen.getByTestId('chip-tile-letter', hidden)).toHaveTextContent('P')
    expect(StyleSheet.flatten(screen.getByTestId('chip-tile', hidden).props.style)).toMatchObject({
      width: 20,
      backgroundColor: theme.categories[6].tint,
    })
    // TalkBack reads the name, not the letter.
    expect(screen.getByRole('button', { name: 'Pets' })).toBeTruthy()
  })

  it('stays inside its row, and cuts a label that is too long for it', async () => {
    await render(<Chip label='Weekend trips with the whole family and friends' />)

    const label = 'Weekend trips with the whole family and friends'
    expect(chipStyle(label).maxWidth).toBe('100%')
    expect(labelStyle(label).flexShrink).toBe(1)
    expect(screen.getByText(label).props.numberOfLines).toBe(1)
  })

  it('tells TalkBack whether it is selected', async () => {
    const { rerender } = await render(<Chip label='All' />)
    expect(screen.getByRole('button', { name: 'All' })).not.toBeSelected()

    await rerender(
      <Chip
        label='All'
        selected
      />
    )
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected()
  })

  it('calls onPress on a tap', async () => {
    const onPress = jest.fn()
    await render(
      <Chip
        label='₹40,000'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: '₹40,000' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('selects and unselects a category in the Selection story', async () => {
    await render(<Selection />)

    const transport = () => screen.getByRole('button', { name: 'Transport' })
    expect(transport()).not.toBeSelected()

    await fireEvent.press(transport())
    expect(transport()).toBeSelected()
    expect(StyleSheet.flatten(transport().props.style).backgroundColor).toBe(theme.colors.surfaceSelected)

    await fireEvent.press(transport())
    expect(transport()).not.toBeSelected()
  })

  it('disables the rest once four are picked in the Selection story', async () => {
    await render(<Selection />)

    await fireEvent.press(screen.getByRole('button', { name: 'Transport' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Bills' }))

    expect(screen.getByText('pick up to four · 4 of 4')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Shopping' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bills' })).toBeEnabled()

    await fireEvent.press(screen.getByRole('button', { name: 'Shopping' }))
    expect(screen.getByRole('button', { name: 'Shopping' })).not.toBeSelected()
  })

  it('fades a disabled chip and ignores taps', async () => {
    const onPress = jest.fn()
    await render(
      <Chip
        label='Shopping'
        disabled
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Shopping' }))

    expect(onPress).not.toHaveBeenCalled()
    expect(chipStyle('Shopping').opacity).toBeLessThan(1)
  })

  it('fills an unselected chip with statePressedBg while pressed', async () => {
    await render(
      <Chip
        label='Transport'
        testOnly_pressed
      />
    )

    expect(chipStyle('Transport').backgroundColor).toBe(theme.colors.statePressedBg)
  })

  it('draws the add kind dashed with a plus, and never selected', async () => {
    await render(
      <Chip
        testID='add'
        kind='add'
        label='Add your own'
        selected
      />
    )

    expect(chipStyle('Add your own')).toMatchObject({
      borderStyle: 'dashed',
      borderColor: theme.colors.lineStrong,
      backgroundColor: undefined,
    })
    expect(screen.getAllByTestId('add-icon', { includeHiddenElements: true }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Add your own' })).not.toBeSelected()
  })

  it('draws the new kind dashed, with a plus and a medium label in brandLink, never selected', async () => {
    await render(
      <Chip
        testID='new'
        kind='new'
        label='New'
        selected
      />
    )

    expect(chipStyle('New')).toMatchObject({ borderStyle: 'dashed', backgroundColor: undefined })
    expect(labelStyle('New')).toMatchObject({ color: theme.colors.brandLink, fontFamily: theme.fonts.body[500] })
    expect(screen.getAllByTestId('new-icon', { includeHiddenElements: true }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'New' })).not.toBeSelected()
  })

  it.each([
    ['l', 44, typography.body.fontSize],
    ['m', 38, typography.caption.fontSize],
    ['preset', 38, typography.meta.fontSize],
    ['filter', 34, typography.meta.fontSize],
    ['s', 30, typography.meta.fontSize],
  ] as const)('draws size %s %i high with its type token', async (size, height, fontSize) => {
    await render(
      <Chip
        size={size}
        label='Bills'
      />
    )

    expect(chipStyle('Bills').minHeight).toBe(height)
    expect(labelStyle('Bills').fontSize).toBe(fontSize)
  })

  it.each(['l', 'm', 'preset', 'filter', 's'] as ChipSize[])(
    'takes taps over at least 44 dp in size %s',
    async (size) => {
      await render(
        <Chip
          size={size}
          label='Bills'
        />
      )

      const { hitSlop } = screen.getByRole('button', { name: 'Bills' }).props
      expect(CHIP_METRICS[size].height + hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET)
    }
  )

  // Design decision of 2026-12-18 (DESIGN-TODO item 9): the budget presets on 02 and 06 are 38 high,
  // 12 at the sides, in meta. m keeps 14 at the sides and caption.
  it('pads preset 12 at the sides, 38 high, and m 14', async () => {
    await render(
      <>
        <Chip
          size='preset'
          label='₹40,000'
        />
        <Chip
          size='m'
          label='₹60,000'
        />
      </>
    )

    expect(chipStyle('₹40,000')).toMatchObject({ minHeight: 38, paddingStart: 12, paddingEnd: 12 })
    expect(labelStyle('₹40,000').fontSize).toBe(typography.meta.fontSize)
    expect(chipStyle('₹60,000')).toMatchObject({ minHeight: 38, paddingStart: 14, paddingEnd: 14 })
  })

  it('is as wide as its label unless stretched', async () => {
    await render(
      <Chip
        size='preset'
        label='₹40,000'
      />
    )

    expect(chipStyle('₹40,000')).toMatchObject({ alignSelf: 'flex-start', justifyContent: 'flex-start' })
  })

  it('fills the width it is given, with the label in the middle, when stretched', async () => {
    await render(
      <Chip
        size='preset'
        label='₹40,000'
        stretch
      />
    )

    expect(chipStyle('₹40,000')).toMatchObject({ alignSelf: 'stretch', justifyContent: 'center' })
  })

  it('stays m unless a size is given', async () => {
    await render(<Chip label='Bills' />)

    expect(chipStyle('Bills').minHeight).toBe(CHIP_METRICS.m.height)
  })

  it('draws amount presets with tabular digits', async () => {
    await render(
      <Chip
        label='₹40,000'
        tabular
      />
    )

    expect(labelStyle('₹40,000').fontVariant).toEqual(['tabular-nums'])
  })

  it.each([
    ['Playground', Playground],
    ['Category', Category],
    ['Letter', Letter],
    ['Filter', Filter],
    ['AmountPreset', AmountPreset],
    ['AddYourOwn', AddYourOwn],
    ['New', New],
    ['Pressed', Pressed],
    ['Disabled', Disabled],
    ['Selection', Selection],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
