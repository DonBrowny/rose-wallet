import { answerMeasure } from '@/test-utils/answer-measure'
import { slotColors } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryCard } from './category-card'
import * as stories from './category-card.stories'

const { Playground, Strip, Looks, LongAmounts } = composeStories(stories)

describe('CategoryCard', () => {
  it('reads as one item with its share', async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Food & dining, ₹4,400, 11% of this month')).toBeTruthy()
  })

  it('fills the bar to the share, in the colour of the category', async () => {
    await render(
      <CategoryCard
        testID='card'
        name='Pets'
        look={{ kind: 'letter', letter: 'P', slot: 5 }}
        amount={250.4}
        share={0.25}
      />
    )

    expect(screen.getByText('P')).toBeTruthy()
    expect(screen.getByText('₹250').props.adjustsFontSizeToFit).toBe(true)
    expect(screen.getByText('Pets').props).toMatchObject({ numberOfLines: 1 })
    const fill = screen.getByTestId('card-bar-fill', { includeHiddenElements: true })
    expect(StyleSheet.flatten(fill.props.style)).toMatchObject({
      width: '25%',
      backgroundColor: slotColors(light, 5).icon,
    })
  })

  it('renders the stories', async () => {
    await render(<Strip />)
    expect(screen.getByText('Groceries')).toBeTruthy()
    await render(<Looks />)
    expect(screen.getByText('Other')).toBeTruthy()
    await render(<LongAmounts />)
    expect(screen.getAllByLabelText('Shopping, ₹99,99,999, 24% of this month')).toHaveLength(2)
  })

  describe('a long amount', () => {
    const hidden = { includeHiddenElements: true }
    const box = (width: number) => ({ x: 0, y: 0, width, height: 17 })
    // The room in the card, and the width of the whole amount.
    const boxes = { 'card-room': box(66), 'card-ruler': box(94), 'card-short-ruler': box(59) }
    let stopMeasuring: () => void

    beforeEach(() => {
      boxes['card-room'] = box(66)
      boxes['card-ruler'] = box(94)
      stopMeasuring = answerMeasure(boxes)
    })

    afterEach(() => stopMeasuring())

    const card = (amount: number) => (
      <CategoryCard
        testID='card'
        name='Food'
        look={{ kind: 'letter', letter: 'F', slot: 0 }}
        amount={amount}
        share={0.5}
      />
    )
    const shown = () => screen.getByTestId('card-amount', hidden)

    it('is short from the first frame on where the whole one does not fit', async () => {
      await render(card(11111111))

      expect(shown().children).toEqual(['₹1.11\u00a0Cr'])
      expect(shown().props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
    })

    it('has TalkBack read all of it', async () => {
      await render(card(11111111))

      expect(screen.getByLabelText('Food, ₹1,11,11,111, 50% of this month')).toBeTruthy()
    })

    it('is drawn in full where it fits', async () => {
      boxes['card-room'] = box(94)
      await render(card(11111111))

      expect(shown().children).toEqual(['₹1,11,11,111'])
    })

    // The room must not depend on which of the two shows: the card would go from one to the other for ever.
    it('keeps the place of the whole amount in the card, out of sight', async () => {
      await render(card(11111111))
      const held = screen.getByTestId('card-held', hidden)

      expect(held.children).toEqual(['₹1,11,11,111'])
      expect(held.props.numberOfLines).toBe(1)
      expect(StyleSheet.flatten(held.props.style)).toMatchObject({ opacity: 0 })
      expect(StyleSheet.flatten(screen.getByTestId('card-amount', hidden).props.style)).toMatchObject({
        position: 'absolute',
      })
    })

    // With no render of the card: the cards beside it changed, or the theme's font did.
    it('follows a change of the room and of the font', async () => {
      await render(card(11111111))
      const layout = async (testID: 'card-room' | 'card-ruler', width: number) => {
        boxes[testID] = box(width)
        await fireEvent(screen.getByTestId(testID, hidden), 'layout', { nativeEvent: { layout: box(width) } })
      }

      await layout('card-room', 100)
      expect(shown().children).toEqual(['₹1,11,11,111'])
      await layout('card-ruler', 122)
      expect(shown().children).toEqual(['₹1.11\u00a0Cr'])
    })

    it('measures again when the amount changes', async () => {
      const { rerender } = await render(card(11111111))
      boxes['card-ruler'] = box(49)
      await rerender(card(4400))

      expect(shown().children).toEqual(['₹4,400'])
    })

    // On the design's own Home (04) ₹5,499 is a pixel too wide, and "₹5.49 K" is no narrower.
    it('stays whole, and gets smaller, when the short form is no narrower', async () => {
      boxes['card-room'] = box(54)
      boxes['card-ruler'] = box(58)
      boxes['card-short-ruler'] = box(62)
      await render(card(38420))

      expect(shown().children).toEqual(['₹38,420'])
      expect(shown().props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true })
      expect(screen.queryByTestId('card-held', hidden)).toBeNull()
    })

    it('never shortens less than ₹1,000: there is nothing shorter', async () => {
      boxes['card-room'] = box(20)
      boxes['card-short-ruler'] = box(94)
      await render(card(999))

      expect(shown().children).toEqual(['₹999'])
      expect(shown().props.adjustsFontSizeToFit).toBe(true)
    })
  })
})
