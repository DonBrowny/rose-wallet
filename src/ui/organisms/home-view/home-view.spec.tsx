import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './home-view.stories'

const {
  Playground,
  UnderPace,
  OnPace,
  AheadOfPace,
  FreshMonth,
  LastDay,
  OverBudget,
  NoExpenses,
  Loading,
  LongContent,
} = composeStories(stories)

describe('HomeView', () => {
  it.each([
    ['04-Home', Playground, ['₹3,581 ahead of pace', '₹1,541', '14 days left', 'within daily']],
    ['under pace', UnderPace, ['₹5,939 under pace', '₹2,221', '14 days left', 'within daily']],
    ['on pace', OnPace, ['On pace for the month', '₹1,793', '14 days left', 'within daily']],
    ['ahead of pace', AheadOfPace, ['₹7,961 ahead of pace', '₹1,229', '14 days left', 'over daily']],
    ['fresh', FreshMonth, ['Fresh month · 30 days to go', '₹2,000', '30 days left', 'nothing yet']],
    // ₹500 is left, but ₹2,000 was safe in the morning.
    ['the last day', LastDay, ['On pace for the month', '₹500', '1 day left', 'within daily']],
    ['over budget', OverBudget, ['₹4,300 over budget', '₹0', '14 days left', 'over daily']],
  ])('shows the figures of a month: %s', async (_, Story, texts) => {
    await render(<Story />)
    for (const text of texts) expect(screen.getAllByText(text).length).toBeGreaterThan(0)
  })

  it("shows each category's share of the month's spending", async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Food & dining, ₹4,400, 11% of this month')).toBeTruthy()
  })

  it('describes each expense by its source and day', async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Uber, ₹265, Read from SMS, Today · 8:40 AM')).toBeTruthy()
    expect(screen.getByLabelText('BigBasket, ₹2,140, Bank statement, Yesterday')).toBeTruthy()
    expect(screen.getByLabelText('Chai with Anjali, ₹120, Typed manually, Yesterday')).toBeTruthy()
    expect(screen.getByLabelText('Airtel broadband, ₹1,199, Read from SMS, Sat, 15 Aug')).toBeTruthy()
  })

  it('leaves the time out for a statement expense of today, and shows paise', async () => {
    const [first] = Playground.args.recent!
    await render(<Playground recent={[{ ...first, amount: 99.5, source: 'statement' }]} />)
    expect(screen.getByLabelText('Blue Tokai Coffee, ₹99.50, Bank statement, Today')).toBeTruthy()
  })

  it('calls the handler of everything that can be pressed', async () => {
    const handlers = {
      onHistory: jest.fn(),
      onSettings: jest.fn(),
      onEditBudget: jest.fn(),
      onAllCategories: jest.fn(),
      onSeeAll: jest.fn(),
      onOpenExpense: jest.fn(),
      onAdd: jest.fn(),
    }
    await render(<Playground {...handlers} />)

    await fireEvent.press(screen.getByLabelText('History'))
    await fireEvent.press(screen.getByLabelText('Settings'))
    await fireEvent.press(screen.getByText('of ₹60,000 budget'))
    await fireEvent.press(screen.getByText('All'))
    await fireEvent.press(screen.getByText('See all 34'))
    await fireEvent.press(screen.getByLabelText(/^Uber/))
    await fireEvent.press(screen.getByLabelText('Add an expense'))

    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1)
    expect(handlers.onOpenExpense).toHaveBeenCalledWith(2)
  })

  it('hides Recent when there are no expenses', async () => {
    await render(<NoExpenses />)
    expect(screen.getByText('Top categories')).toBeTruthy()
    expect(screen.queryByText('Recent')).toBeNull()
  })

  it('shows only the header and the add button while loading', async () => {
    await render(<Loading />)
    expect(screen.getByText('August 2026')).toBeTruthy()
    expect(screen.getByTestId('home-add')).toBeTruthy()
    expect(screen.queryByTestId('home-gauge')).toBeNull()
  })

  it('renders long names and an expense with no category', async () => {
    await render(<LongContent />)
    expect(screen.getByLabelText('Uber, ₹99.50, Typed manually, Today · 12:05 AM')).toBeTruthy()
  })
})
