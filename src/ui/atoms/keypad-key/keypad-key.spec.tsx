import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Delete } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { KeypadKey } from './keypad-key'
import * as stories from './keypad-key.stories'

const { Playground, States, Disabled, Keypad } = composeStories(stories)

const theme = light

function keyStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

describe('KeypadKey', () => {
  it('draws a 52 high key with md corners and no fill', () => {
    render(
      <KeypadKey
        label='7'
        onPress={() => {}}
      />
    )

    expect(keyStyle('7')).toMatchObject({ height: 52, borderRadius: theme.radius.md, flex: 1 })
    expect(keyStyle('7').backgroundColor).toBeUndefined()
  })

  it('writes the digit in the keypad token, in textPrimary', () => {
    render(
      <KeypadKey
        label='7'
        onPress={() => {}}
      />
    )

    expect(StyleSheet.flatten(screen.getByText('7').props.style)).toMatchObject({
      fontFamily: theme.fonts.body[theme.fonts.bodyWeight],
      fontSize: typography.keypad.fontSize,
      color: theme.colors.textPrimary,
    })
  })

  it('fills surfaceSelected while pressed', () => {
    render(
      <KeypadKey
        label='8'
        testOnly_pressed
        onPress={() => {}}
      />
    )

    expect(keyStyle('8').backgroundColor).toBe(theme.colors.surfaceSelected)
  })

  it('reports a press', () => {
    const onPress = jest.fn()
    render(
      <KeypadKey
        label='7'
        onPress={onPress}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: '7' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('draws the delete key as an icon labelled Delete, with a long press', () => {
    const onPress = jest.fn()
    const onLongPress = jest.fn()
    render(
      <KeypadKey
        kind='delete'
        onPress={onPress}
        onLongPress={onLongPress}
      />
    )

    const key = screen.getByRole('button', { name: 'Delete' })
    expect(screen.UNSAFE_getByType(Delete).props.color).toBe(theme.colors.textPrimary)

    fireEvent.press(key)
    fireEvent(key, 'longPress')

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(onLongPress).toHaveBeenCalledTimes(1)
  })

  it('reads an accessibilityLabel in place of the label', () => {
    render(
      <KeypadKey
        label='·'
        accessibilityLabel='Decimal point'
        onPress={() => {}}
      />
    )

    expect(screen.getByRole('button', { name: 'Decimal point' })).toBeTruthy()
  })

  it('ignores presses when disabled, and draws the disabled foreground', () => {
    const onPress = jest.fn()
    render(
      <KeypadKey
        label='7'
        disabled
        onPress={onPress}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: '7' }))

    expect(onPress).not.toHaveBeenCalled()
    expect(StyleSheet.flatten(screen.getByText('7').props.style).color).toBe(theme.colors.actionDisabledFg)
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['States', States],
      ['Disabled', Disabled],
      ['Keypad', Keypad],
    ])('renders %s', (_, Story) => {
      render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('types and deletes an amount on the keypad', () => {
      render(<Keypad />)

      fireEvent.press(screen.getByRole('button', { name: '4' }))
      fireEvent.press(screen.getByRole('button', { name: '8' }))
      fireEvent.press(screen.getByRole('button', { name: '0' }))
      expect(screen.getByText('₹480')).toBeTruthy()

      fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
      expect(screen.getByText('₹48')).toBeTruthy()

      fireEvent(screen.getByRole('button', { name: 'Delete' }), 'longPress')
      expect(screen.getByText('₹0')).toBeTruthy()
    })
  })
})
