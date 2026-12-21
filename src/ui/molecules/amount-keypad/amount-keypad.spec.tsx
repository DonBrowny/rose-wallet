import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AmountKeypad } from './amount-keypad'
import * as stories from './amount-keypad.stories'

const { Playground } = composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('AmountKeypad', () => {
  it('says which key was pressed', async () => {
    const onKey = jest.fn()
    await render(<AmountKeypad onKey={onKey} />)

    const names = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Decimal point', '0', 'Delete']
    expect(screen.getAllByRole('button').map((key) => key.props.accessibilityLabel)).toEqual(names)
    for (const name of names) await press(name)

    expect(onKey.mock.calls.flat()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'delete'])
  })

  it('clears on a long press of delete', async () => {
    const onKey = jest.fn()
    await render(<AmountKeypad onKey={onKey} />)

    await fireEvent(screen.getByTestId('keypad-delete'), 'longPress')

    expect(onKey).toHaveBeenCalledWith('clear')
  })

  it('types, deletes and clears an amount in the story', async () => {
    await render(<Playground />)

    for (const key of ['4', '8', '0', '0']) await press(key)
    expect(screen.getByText('₹4,800')).toBeTruthy()
    await press('Delete')
    expect(screen.getByText('₹480')).toBeTruthy()
    await fireEvent(screen.getByTestId('keypad-delete'), 'longPress')
    expect(screen.getByText('₹0')).toBeTruthy()
  })
})
