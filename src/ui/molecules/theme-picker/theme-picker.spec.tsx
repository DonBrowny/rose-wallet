import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './theme-picker.stories'

const { Playground, Chosen, Narrow, NarrowTwoRows } = composeStories(stories)

const names = () => screen.getAllByRole('radio').map(({ props }) => props.accessibilityLabel)
const chosen = () =>
  screen
    .getAllByRole('radio')
    .filter(({ props }) => props.accessibilityState.checked)
    .map(({ props }) => props.accessibilityLabel)

describe('ThemePicker', () => {
  it('offers System, Light, Dark and Extra dark, with one marked, in a group TalkBack names', async () => {
    await render(<Narrow />)

    expect(names()).toEqual(['System, follows your phone', 'Light', 'Dark', 'Extra dark'])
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
    await fireEvent.press(screen.getByTestId('theme-system'))
    expect(onChange).toHaveBeenLastCalledWith('system')
  })

  it('moves the mark in the playground', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }))

    expect(chosen()).toEqual(['Dark'])
  })

  it('stands in one row, or in two of two', async () => {
    const basis = () => StyleSheet.flatten(screen.getByTestId('theme-system').props.style).flexBasis
    await render(<Narrow />)
    expect(basis()).toBe(0)
    await screen.rerender(<NarrowTwoRows />)
    expect(basis()).toBe('45%')
  })

  it('shows each one chosen', async () => {
    await render(<Chosen />)

    expect(chosen()).toEqual(['System, follows your phone', 'Light', 'Dark', 'Extra dark'])
  })
})
