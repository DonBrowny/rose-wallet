import { getIcon } from '@/test-utils/host-queries'
import { CATEGORIES, slotColors, SOURCES } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { tokenLook } from '@/utils/category/category-look'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ExpenseRow, type ExpenseRowProps } from './expense-row'
import * as stories from './expense-row.stories'
import { EXPENSE_ROW_MIN_HEIGHT } from './expense-row.styles'

const { Playground, Home, Compact, Sources, States, LongText } = composeStories(stories)

const base: ExpenseRowProps = {
  look: tokenLook(CATEGORIES.travel),
  merchant: 'Uber',
  amount: '₹265',
  source: 'sms',
  detail: 'Today · 8:40 AM',
  testID: 'row',
}

function rowStyle() {
  return StyleSheet.flatten(screen.getByTestId('row').props.style)
}

describe('ExpenseRow', () => {
  it('draws the merchant, the source with the detail, and the amount', async () => {
    await render(<ExpenseRow {...base} />)

    expect(screen.getByText('Uber', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('Today · 8:40 AM', { includeHiddenElements: true })).toBeTruthy()
    expect(getIcon(SOURCES.sms.icon)).toBeTruthy()
    expect(screen.getByText('₹265', { includeHiddenElements: true })).toBeTruthy()
  })

  it('draws the merchant on one line in body medium and the amount in title, tabular', async () => {
    await render(<ExpenseRow {...base} />)

    const merchant = screen.getByText('Uber', { includeHiddenElements: true })
    expect(merchant.props.numberOfLines).toBe(1)
    expect(StyleSheet.flatten(merchant.props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      fontFamily: light.fonts.body[500],
      color: light.colors.textPrimary,
    })
    expect(StyleSheet.flatten(screen.getByText('₹265', { includeHiddenElements: true }).props.style)).toMatchObject({
      fontSize: typography.title.fontSize,
      fontFamily: light.fonts.body[500],
      fontVariant: ['tabular-nums'],
      flexShrink: 0,
    })
  })

  it('draws the category tile from its slot', async () => {
    await render(
      <ExpenseRow
        {...base}
        look={{ ...tokenLook(CATEGORIES.travel), slot: 12 }}
      />
    )

    expect(
      StyleSheet.flatten(screen.getByTestId('row-tile', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      width: 36,
      backgroundColor: slotColors(light, 12).tint,
    })
  })

  it('is at least 44 high, with a lineSubtle hairline under it by default', async () => {
    await render(<ExpenseRow {...base} />)

    expect(rowStyle()).toMatchObject({
      minHeight: EXPENSE_ROW_MIN_HEIGHT,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: light.colors.lineSubtle,
    })
    expect(EXPENSE_ROW_MIN_HEIGHT).toBeGreaterThanOrEqual(44)
  })

  it('drops the hairline on request', async () => {
    await render(
      <ExpenseRow
        {...base}
        divider={false}
      />
    )

    expect(rowStyle().borderBottomWidth).toBe(0)
  })

  it('is tighter in the compact density: the same 36 dp tile, 12 above and below', async () => {
    await render(
      <ExpenseRow
        {...base}
        density='compact'
      />
    )

    expect(rowStyle().paddingVertical).toBe(12)
    expect(StyleSheet.flatten(screen.getByTestId('row-tile', { includeHiddenElements: true }).props.style).width).toBe(
      36
    )
  })

  it('is one button for TalkBack that reads the merchant, amount, source and detail', async () => {
    const onPress = jest.fn()
    await render(
      <ExpenseRow
        {...base}
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Uber, ₹265, Read from SMS, Today · 8:40 AM' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a button', jest.fn()],
    ['not pressable', undefined],
  ])('has no TalkBack item inside it when %s: the source mark does not speak twice', async (_, onPress) => {
    await render(
      <ExpenseRow
        {...base}
        onPress={onPress}
      />
    )

    expect(screen.queryByLabelText('Read from SMS, Today · 8:40 AM')).toBeNull()
    expect(screen.getByLabelText('Read from SMS, Today · 8:40 AM', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Uber, ₹265, Read from SMS, Today · 8:40 AM')).toBeTruthy()
  })

  it('is not a button without onPress', async () => {
    await render(<ExpenseRow {...base} />)

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByLabelText('Uber, ₹265, Read from SMS, Today · 8:40 AM')).toBeTruthy()
  })

  it('fills with statePressedBg when pressed', async () => {
    await render(
      <ExpenseRow
        {...base}
        onPress={jest.fn()}
        showPressed
      />
    )

    expect(rowStyle().backgroundColor).toBe(light.colors.statePressedBg)
  })

  it.each([
    ['Playground', Playground],
    ['Home', Home],
    ['Compact', Compact],
    ['Sources', Sources],
    ['States', States],
    ['LongText', LongText],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
