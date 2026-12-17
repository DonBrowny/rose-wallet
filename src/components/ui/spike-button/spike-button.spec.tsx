import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './spike-button.stories'

const { Filled, Disabled } = composeStories(stories)

describe('SpikeButton stories', () => {
  it('renders a story with its args', () => {
    render(<Filled />)

    expect(screen.getByRole('button', { name: 'Add expense' })).toBeTruthy()
  })

  it('lets a test override the story args', () => {
    const onPress = jest.fn()
    render(
      <Filled
        label='Save'
        onPress={onPress}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: 'Save' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('renders the disabled story as disabled', () => {
    render(<Disabled />)

    expect(screen.getByRole('button', { name: 'Add expense' })).toBeDisabled()
  })
})
