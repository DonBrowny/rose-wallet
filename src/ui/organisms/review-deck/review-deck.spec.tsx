import { MORE_SWIGGY } from '@/gallery/sample-more-spends'
import { APOLLO, SPENDS, SWIGGY } from '@/gallery/sample-spends'
import { drag, layOutCard } from '@/test-utils/swipe'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './review-deck.stories'

const { Playground, LastCard, LongBehind } = composeStories(stories)

async function renderDeck(element: ReactElement) {
  await render(element, { wrapper: GestureHandlerRootView })
  await layOutCard('review-card')
}

describe('ReviewDeck', () => {
  it('shows the first spend to TalkBack, and draws the two behind it', async () => {
    await renderDeck(<Playground spends={[...SPENDS, { ...SWIGGY, id: 9 }]} />)

    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    expect(screen.queryByText('Apollo Pharmacy')).toBeNull()
    expect(screen.getAllByTestId(/^review-behind-/, { includeHiddenElements: true })).toHaveLength(2)
  })

  it.each([
    ['Add', 200, 'onAdd'],
    ['Skip', -200, 'onSkip'],
  ] as const)('does the same on %s as on a swipe', async (button, distance, handler) => {
    const handlers = { onAdd: jest.fn(async () => false), onSkip: jest.fn(async () => false) }
    await renderDeck(<Playground {...handlers} />)

    await fireEvent.press(screen.getByRole('button', { name: button }))
    await waitFor(() => expect(handlers[handler]).toHaveBeenCalledTimes(1))
    await drag('review-card', distance)
    await waitFor(() => expect(handlers[handler]).toHaveBeenCalledTimes(2))

    expect(handlers[handler].mock.calls).toEqual([[SWIGGY], [SWIGGY]])
    expect(handlers[handler === 'onAdd' ? 'onSkip' : 'onAdd']).not.toHaveBeenCalled()
  })

  it('selects the spend’s category, and says which other was tapped', async () => {
    const onSelectCategory = jest.fn()
    await renderDeck(<Playground onSelectCategory={onSelectCategory} />)

    expect(screen.getByRole('button', { name: 'Groceries' })).toBeSelected()
    await fireEvent.press(screen.getByText('Bills'))
    expect(onSelectCategory).toHaveBeenCalledWith(SWIGGY, 4)
  })

  it('has empty frames behind an offer, and the next cards behind a spend', async () => {
    const behind = () =>
      screen.getAllByTestId(/^review-behind-/, { includeHiddenElements: true }).map((card) => within(card))
    const texts = () => behind().map((card) => card.queryAllByText(/./, { includeHiddenElements: true }).length > 0)
    await render(<Playground offers={[MORE_SWIGGY]} />, { wrapper: GestureHandlerRootView })
    expect(texts()).toEqual([false, false])
    await screen.rerender(<Playground />)
    expect(texts()).toEqual([true, true])
  })

  it('moves on when the first spend is gone', async () => {
    await renderDeck(<LongBehind />)
    await screen.rerender(<LastCard spends={[APOLLO]} />)
    expect(screen.getByText('Apollo Pharmacy')).toBeTruthy()
    expect(screen.queryAllByTestId(/^review-behind-/, { includeHiddenElements: true })).toHaveLength(0)
  })
})
