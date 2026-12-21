import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './all-expenses-view.stories'

const { Playground, CurrentMonth, PastMonth, Empty, Loading, Failed } = composeStories(stories)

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
    expect(screen.getByLabelText('BigBasket, ₹2,140, Bank statement, Groceries')).toBeTruthy()
    expect(screen.getByLabelText('Chai with Anjali, ₹120, Typed manually, Food & dining')).toBeTruthy()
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

  it('says when a month has no expenses, and keeps the + button', async () => {
    await render(<Empty />)

    expect(screen.getByText('No expenses in August')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeTruthy()
  })

  it('shows neither the list nor the empty state while loading', async () => {
    await render(<Loading />)

    expect(screen.queryByTestId('expenses-list')).toBeNull()
    expect(screen.queryByTestId('expenses-empty')).toBeNull()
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
    ['Loading', Loading],
    ['Failed', Failed],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
