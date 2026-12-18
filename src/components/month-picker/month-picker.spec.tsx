import { useGetEarliestExpenseDate } from '@/hooks/use-get-expenses-by-month'
import { palette } from '@/theme/legacy'
import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'
import { MonthPicker } from './month-picker'

jest.mock('@/hooks/use-get-expenses-by-month', () => ({ useGetEarliestExpenseDate: jest.fn() }))

const mockEarliest = useGetEarliestExpenseDate as jest.Mock

// Months are 0-based, as in Date.
describe('MonthPicker', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 14), doNotFake: ['setTimeout', 'setInterval', 'nextTick'] })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('shows only the current month when there are no expenses', async () => {
    mockEarliest.mockReturnValue({ data: null })

    const { getByText, queryByText } = await render(
      <MonthPicker
        selectedYear={2026}
        selectedMonth={11}
        onMonthSelect={jest.fn()}
      />
    )

    expect(getByText('This Month')).toBeTruthy()
    expect(queryByText('Last Month')).toBeNull()
  })

  it('starts at the month of the earliest expense', async () => {
    mockEarliest.mockReturnValue({ data: new Date(2026, 9, 3) })
    const onMonthSelect = jest.fn()

    const { getByText, queryByText } = await render(
      <MonthPicker
        selectedYear={2026}
        selectedMonth={11}
        onMonthSelect={onMonthSelect}
      />
    )

    await fireEvent.press(getByText('Oct 26'))
    expect(onMonthSelect).toHaveBeenCalledWith(2026, 9)
    expect(queryByText('Sep 26')).toBeNull()
  })

  it('highlights an older selected month that a link opened', async () => {
    mockEarliest.mockReturnValue({ data: new Date(2026, 9, 3) })

    const { getByText } = await render(
      <MonthPicker
        selectedYear={2026}
        selectedMonth={9}
        onMonthSelect={jest.fn()}
      />
    )

    expect(StyleSheet.flatten(getByText('Oct 26').props.style).color).toBe(palette.ink[7])
  })

  it('still lists the selected month before the earliest expense has loaded', async () => {
    mockEarliest.mockReturnValue({ data: undefined })

    const { getByText } = await render(
      <MonthPicker
        selectedYear={2026}
        selectedMonth={9}
        onMonthSelect={jest.fn()}
      />
    )

    expect(StyleSheet.flatten(getByText('Oct 26').props.style).color).toBe(palette.ink[7])
  })
})
