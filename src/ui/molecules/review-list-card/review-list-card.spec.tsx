import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './review-list-card.stories'

const { Playground, Spends, Edges, MessageOpen } = composeStories(stories)

describe('ReviewListCard', () => {
  it('shows the spend, its message and its category', async () => {
    await render(<Playground />)

    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    expect(screen.getByText('₹642')).toBeTruthy()
    expect(screen.getByText(/^Today · 7:58\sPM · HDFC XX4412$/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Message, HDFC Bank: Rs\.642\.00 debited/ })).toBeCollapsed()
    expect(screen.getByText('Groceries')).toBeTruthy()
  })

  it('names the spend on each of its buttons', async () => {
    const handlers = { onPressCategory: jest.fn(), onSkip: jest.fn(), onAdd: jest.fn() }
    await render(<Playground {...handlers} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Category for Swiggy Instamart, Groceries' }))
    expect(handlers.onPressCategory).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Skip Swiggy Instamart, ₹642' }))
    expect(handlers.onSkip).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Add Swiggy Instamart, ₹642' }))
    expect(handlers.onAdd).toHaveBeenCalledTimes(1)
  })

  it('opens and closes the message', async () => {
    const onToggleMessage = jest.fn()
    await render(<Playground onToggleMessage={onToggleMessage} />)
    await fireEvent.press(screen.getByRole('button', { name: /^Message, / }))
    expect(onToggleMessage).toHaveBeenCalledTimes(1)
    await screen.rerender(<MessageOpen />)
    expect(screen.getByRole('button', { name: /^Message, Sent Rs\.263\.00\s+From HDFC Bank/ })).toBeExpanded()
  })

  it('draws the three spends of the design, and one with nothing known', async () => {
    await render(<Spends />)
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(3)
    await screen.rerender(<Edges />)
    expect(screen.getByRole('button', { name: 'Category for Unknown, Other' })).toBeTruthy()
  })
})
