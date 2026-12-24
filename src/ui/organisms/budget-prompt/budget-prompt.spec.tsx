import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './budget-prompt.stories'

const { Playground, OneExpense, LargeAmount } = composeStories(stories)

describe('BudgetPrompt', () => {
  it.each([
    ['several expenses', Playground, ['Spent in August', '38,420', '34 expenses · 14 days left']],
    ['one expense on the last day', OneExpense, ['480', '1 expense · 1 day left']],
    ['a large amount', LargeAmount, ['1,23,45,678', '1,204 expenses · 14 days left']],
  ])('shows the month: %s', async (_, Story, texts) => {
    await render(<Story />)
    for (const text of texts) expect(screen.getByText(text)).toBeTruthy()
  })

  it('reads the month as one sentence', async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Spent in August, ₹38,420, 34 expenses · 14 days left')).toBeTruthy()
  })

  it('asks for a budget', async () => {
    const onSetBudget = jest.fn()
    await render(<Playground onSetBudget={onSetBudget} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Set a budget' }))
    expect(onSetBudget).toHaveBeenCalledTimes(1)
  })
})
