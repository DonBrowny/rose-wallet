import { getIcon } from '@/test-utils/host-queries'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { Shapes, ShoppingCart } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import * as stories from './review-card.stories'
import { REVIEW_CARD_HEIGHT } from './review-card.styles'

const { Playground, Spends, Edges } = composeStories(stories)

describe('ReviewCard', () => {
  it('shows the amount, the merchant, when and where from, the message and the category’s icon', async () => {
    await render(<Playground testID='card' />)

    expect(screen.getByText('₹642')).toBeTruthy()
    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    expect(screen.getByText(/^Today · 7:58\sPM · HDFC XX4412$/)).toBeTruthy()
    expect(screen.getByLabelText(/^HDFC Bank: Rs\.642\.00 debited/)).toBeTruthy()
    expect(getIcon(ShoppingCart)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('card').props.style)).toMatchObject({ minHeight: REVIEW_CARD_HEIGHT })
  })

  it('names the category above everything else, and TalkBack reads it with the spend', async () => {
    await render(<Playground testID='card' />)
    expect(screen.getByTestId('card-category-name')).toHaveTextContent('Groceries')
    expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
      expect.stringMatching(/^₹642, Swiggy Instamart, Today · 7:58\sPM · HDFC XX4412, Category Groceries$/),
      expect.stringMatching(/^HDFC Bank: Rs\.642\.00 debited/),
    ])
    // The first text drawn: a long message under it can't push it out of view.
    expect(screen.getAllByText(/./)[0]).toHaveTextContent('Groceries')
  })

  it('keeps the swipe hint from TalkBack, which has the buttons', async () => {
    await render(<Playground />)
    expect(screen.queryByText('Swipe right to add, left to skip')).toBeNull()
    expect(screen.getByText('Swipe right to add, left to skip', { includeHiddenElements: true })).toBeTruthy()
  })

  it('shows paise when there are some, and Other when no category is known', async () => {
    await render(<Edges />)
    expect(screen.getByText('₹99.50')).toBeTruthy()
    expect(screen.getByText('₹1,23,45,678.90')).toBeTruthy()
    expect(getIcon(Shapes)).toBeTruthy()
    expect(screen.getByText(/^Weekend trips with the whole family/).props.numberOfLines).toBe(2)
    expect(screen.getByText('Other')).toBeTruthy()
  })

  it('draws the three spends of the design', async () => {
    await render(<Spends />)
    for (const amount of ['₹642', '₹385', '₹940']) expect(screen.getByText(amount)).toBeTruthy()
  })
})
