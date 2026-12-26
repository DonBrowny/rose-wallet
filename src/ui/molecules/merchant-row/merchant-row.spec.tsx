import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './merchant-row.stories'

const { Playground, States } = composeStories(stories)

describe('MerchantRow', () => {
  it('reads as one button, with the category and the number of expenses, and opens', async () => {
    const onPress = jest.fn()
    await render(<Playground onPress={onPress} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Swiggy, Food & dining, 84 expenses' }))

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Food & dining · 84 expenses')).toBeTruthy()
  })

  it('leaves out a category there is not, and counts one', async () => {
    await render(<States />)

    expect(screen.getByRole('button', { name: 'Corner Dairy, 0 expenses' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '9876543210@ybl, Uncategorized, 1 expense' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Swiggy, Also Bundl Technologies, 84 expenses' })).toBeTruthy()
  })
})
