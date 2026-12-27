import { getIcon } from '@/test-utils/host-queries'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { ShoppingCart } from 'lucide-react-native'
import * as stories from './category-heading.stories'

const { Playground, States } = composeStories(stories)

describe('CategoryHeading', () => {
  it('names the category beside its icon', async () => {
    await render(<Playground testID='heading' />)
    expect(screen.getByTestId('heading-name')).toHaveTextContent('Groceries')
    expect(getIcon(ShoppingCart)).toBeTruthy()
  })

  it('gives a long name two lines', async () => {
    await render(<States />)
    expect(screen.getByText('Other')).toBeTruthy()
    expect(screen.getByText(/^Weekend trips with the whole family/).props.numberOfLines).toBe(2)
  })
})
