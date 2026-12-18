import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ArrowLeft } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { IconButton } from './icon-button'
import * as stories from './icon-button.stories'

const { Playground, States, Colors, Selected, AppBar } = composeStories(stories)

// The Jest setup registers the themes; the first, light, is the active one.
const { colors, radius } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

function iconStroke() {
  return screen.getAllByTestId('back-icon', { includeHiddenElements: true })[0].props.stroke
}

describe('IconButton', () => {
  it('is a button named by its accessibility label, and calls onPress', async () => {
    const onPress = jest.fn()
    await render(
      <IconButton
        icon={ArrowLeft}
        accessibilityLabel='Back'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does not call onPress when disabled, and draws the icon in the disabled colour', async () => {
    const onPress = jest.fn()
    await render(
      <IconButton
        testID='back'
        icon={ArrowLeft}
        accessibilityLabel='Back'
        onPress={onPress}
        disabled
      />
    )

    const button = screen.getByRole('button', { name: 'Back' })
    await fireEvent.press(button)

    expect(onPress).not.toHaveBeenCalled()
    expect(button.props.accessibilityState).toMatchObject({ disabled: true })
    expect(iconStroke()).toBe(colors.actionDisabledFg)
  })

  it('is 44 × 44 with radius.button and no fill, and draws a 20 dp icon in textPrimary', async () => {
    await render(
      <IconButton
        testID='back'
        icon={ArrowLeft}
        accessibilityLabel='Back'
      />
    )

    const style = buttonStyle('Back')
    expect(style).toMatchObject({ width: 44, height: 44, borderRadius: radius.button })
    expect(style.backgroundColor).toBeUndefined()
    const icon = screen.getAllByTestId('back-icon', { includeHiddenElements: true })[0]
    expect(icon.props.stroke).toBe(colors.textPrimary)
    expect(icon.props.width).toBe(20)
  })

  it('takes an icon colour by token name', async () => {
    await render(
      <IconButton
        testID='back'
        icon={ArrowLeft}
        accessibilityLabel='Back'
        color='textSubtle'
      />
    )

    expect(iconStroke()).toBe(colors.textSubtle)
  })

  it('fills statePressedBg when pressed', async () => {
    await render(
      <IconButton
        icon={ArrowLeft}
        accessibilityLabel='Back'
        showPressed
      />
    )

    expect(buttonStyle('Back').backgroundColor).toBe(colors.statePressedBg)
  })

  it('fills actionPrimaryBg when selected, with the icon in actionPrimaryFg, and says so to TalkBack', async () => {
    await render(
      <IconButton
        testID='back'
        icon={ArrowLeft}
        accessibilityLabel='Back'
        selected
      />
    )

    expect(buttonStyle('Back').backgroundColor).toBe(colors.actionPrimaryBg)
    expect(iconStroke()).toBe(colors.actionPrimaryFg)
    expect(screen.getByRole('button', { name: 'Back' }).props.accessibilityState).toMatchObject({ selected: true })
  })

  it('takes the disabled fill and icon when disabled and selected, so it reads as disabled', async () => {
    await render(
      <IconButton
        testID='back'
        icon={ArrowLeft}
        accessibilityLabel='Back'
        selected
        disabled
      />
    )

    expect(buttonStyle('Back').backgroundColor).toBe(colors.actionDisabledBg)
    expect(iconStroke()).toBe(colors.actionDisabledFg)
  })

  it('switches the selected view in the Selected story', async () => {
    await render(<Selected />)

    await fireEvent.press(screen.getByRole('button', { name: 'List view' }))

    expect(screen.getByRole('button', { name: 'List view' }).props.accessibilityState.selected).toBe(true)
    expect(screen.getByRole('button', { name: 'Card view' }).props.accessibilityState.selected).toBe(false)
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['Colors', Colors],
    ['AppBar', AppBar],
  ])('renders the %s story, with a label on every button', async (_, Story) => {
    await render(<Story />)

    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((button) => expect(button.props.accessibilityLabel).toBeTruthy())
  })
})
