import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './all-expenses-view.stories'

const { Playground, CurrentMonth, PastMonth, WithoutName, Empty, EmptyPastMonth, Loading, Failed } =
  composeStories(stories)

describe('AllExpensesView', () => {
  it('shows the month in the bar', async () => {
    await render(<CurrentMonth />)

    expect(screen.getByRole('header', { name: 'August expenses' })).toBeTruthy()
  })

  it("groups the month by day, each with the day's total", async () => {
    await render(<CurrentMonth />)

    expect(screen.getByLabelText('Today, ₹745')).toBeTruthy()
    expect(screen.getByLabelText('Yesterday, ₹2,260')).toBeTruthy()
    expect(screen.getByLabelText('Sat, 15 Aug, ₹2,998')).toBeTruthy()
    expect(screen.getByLabelText('Wed, 12 Aug, ₹2,000')).toBeTruthy()
  })

  it('shows each expense with its category and source', async () => {
    await render(<CurrentMonth />)

    expect(screen.getByLabelText('Blue Tokai Coffee, ₹480, Read from SMS, Food & dining')).toBeTruthy()
    expect(screen.getByLabelText('BigBasket, ₹2,140, Read from statement, Groceries')).toBeTruthy()
    expect(screen.getByLabelText('Chai with Anjali, ₹120, Typed in, Food & dining')).toBeTruthy()
  })

  it('shows an expense from a screenshot as the others', async () => {
    const [day] = CurrentMonth.args.days!
    const [first] = day.expenses
    await render(<CurrentMonth days={[{ ...day, expenses: [{ ...first, source: 'screenshot' }] }]} />)

    expect(screen.getByLabelText('Blue Tokai Coffee, ₹480, Read from screenshot, Food & dining')).toBeTruthy()
  })

  it('titles a typed expense with no name by its category, with "Typed in" below, and leaves the rest Unknown', async () => {
    await render(<WithoutName />)

    expect(screen.getByLabelText('Food & dining, ₹50, Typed in')).toBeTruthy()
    expect(screen.getAllByText('Food & dining', { includeHiddenElements: true })).toHaveLength(1)
    expect(screen.getByText('Typed in', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Unknown, ₹80, Typed in, Uncategorized')).toBeTruthy()
    expect(screen.getByLabelText('Unknown, ₹265, Read from SMS, Transport')).toBeTruthy()
  })

  it('opens the expense a row is for', async () => {
    const onOpenExpense = jest.fn()
    await render(<CurrentMonth onOpenExpense={onOpenExpense} />)

    await fireEvent.press(screen.getByTestId('expenses-row-2'))

    expect(onOpenExpense).toHaveBeenCalledWith(3)
  })

  it('goes back, and adds with the + button', async () => {
    const onBack = jest.fn()
    const onAdd = jest.fn()
    await render(
      <CurrentMonth
        onBack={onBack}
        onAdd={onAdd}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Add expense' }))

    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('has no filter button: it is not designed yet', async () => {
    await render(<CurrentMonth />)

    expect(screen.queryByRole('button', { name: /filter/i })).toBeNull()
  })

  it('names every day by its date in a past month', async () => {
    await render(<PastMonth />)

    expect(screen.getByRole('header', { name: 'July 2025 expenses' })).toBeTruthy()
    expect(screen.queryByText('Today')).toBeNull()
    expect(screen.getByTestId('expenses-day-2026-6-31')).toBeTruthy()
  })

  it('says when this month has no expenses yet, and keeps the + button', async () => {
    await render(<Empty />)

    expect(screen.getByText('No expenses yet in August')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeTruthy()
  })

  it('says a past month had no expenses', async () => {
    await render(<EmptyPastMonth />)

    expect(screen.getByText('No expenses in July')).toBeTruthy()
  })

  it('shows nothing while loading, then skeleton rows after 300 ms', async () => {
    jest.useFakeTimers()
    try {
      await render(<Loading loadingDelay={undefined} />)

      expect(screen.queryByTestId('expenses-list')).toBeNull()
      expect(screen.queryByTestId('expenses-empty')).toBeNull()
      await act(async () => jest.advanceTimersByTime(299))
      expect(screen.queryByTestId('expenses-loading')).toBeNull()
      await act(async () => jest.advanceTimersByTime(1))
      expect(screen.getByLabelText('Loading expenses')).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })

  it('lifts the + button above a toast', async () => {
    await render(<CurrentMonth fabLift={64} />)

    expect(screen.getByTestId('expenses-add')).toHaveStyle({ bottom: 24 + 64 })
  })

  it('offers Try again when the expenses could not be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(screen.getByText('Something went wrong')).toBeTruthy()
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Playground', Playground],
    ['CurrentMonth', CurrentMonth],
    ['PastMonth', PastMonth],
    ['Empty', Empty],
    ['EmptyPastMonth', EmptyPastMonth],
    ['Loading', Loading],
    ['Failed', Failed],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
