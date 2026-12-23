import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './theme-picker.stories'

const { Playground, Chosen, Narrow } = composeStories(stories)

const names = () => screen.getAllByRole('radio').map(({ props }) => props.accessibilityLabel)
const chosen = () =>
  screen
    .getAllByRole('radio')
    .filter(({ props }) => props.accessibilityState.checked)
    .map(({ props }) => props.accessibilityLabel)

describe('ThemePicker', () => {
  it('offers Light, Dark and Extra dark, with one marked, in a group TalkBack names', async () => {
    await render(<Narrow />)

    expect(names()).toEqual(['Light', 'Dark', 'Extra dark'])
    expect(chosen()).toEqual(['Extra dark'])
    expect(screen.getByLabelText('Theme')).toHaveProp('accessibilityRole', 'radiogroup')
    expect(screen.getByText('Changes every screen at once')).toBeTruthy()
  })

  it('asks for the theme that is tapped', async () => {
    const onChange = jest.fn()
    await render(<Narrow onChange={onChange} />)

    await fireEvent.press(screen.getByTestId('theme-light'))
    expect(onChange).toHaveBeenCalledWith('light')
    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }))
    expect(onChange).toHaveBeenLastCalledWith('dark')
  })

  it('moves the mark in the playground', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }))

    expect(chosen()).toEqual(['Dark'])
  })

  it('shows each theme chosen', async () => {
    await render(<Chosen />)

    expect(chosen()).toEqual(['Light', 'Dark', 'Extra dark'])
  })
})
