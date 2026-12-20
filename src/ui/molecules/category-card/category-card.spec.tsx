import { slotColors } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryCard } from './category-card'
import * as stories from './category-card.stories'

const { Playground, Strip, Looks } = composeStories(stories)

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
  })
})
