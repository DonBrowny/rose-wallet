import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Pencil } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { TextButton } from './text-button'
import * as stories from './text-button.stories'

const { Playground, Tones, States, WithoutIcon } = composeStories(stories)

// The Jest setup registers the themes; the first, light, is the active one.
const { colors } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

function labelStyle(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style)
}

describe('TextButton', () => {
  it('is a button named by its label, and calls onPress', async () => {
    const onPress = jest.fn()
    await render(
      <TextButton
        label='Edit a copy'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Edit a copy' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does not call onPress when disabled, and draws the label in the disabled colour', async () => {
    const onPress = jest.fn()
    await render(
      <TextButton
        label='Edit a copy'
        onPress={onPress}
        disabled
      />
    )

    const button = screen.getByRole('button', { name: 'Edit a copy' })
    await fireEvent.press(button)

    expect(onPress).not.toHaveBeenCalled()
    expect(button.props.accessibilityState).toMatchObject({ disabled: true })
    expect(labelStyle('Edit a copy').color).toBe(colors.actionDisabledFg)
  })

  it('draws a 13 px medium label and icon in brandLink, at least 44 high, with no fill', async () => {
    await render(
      <TextButton
        testID='edit'
        icon={Pencil}
        label='Edit a copy'
      />
    )

    expect(labelStyle('Edit a copy')).toMatchObject({
      fontSize: typography.caption.fontSize,
      fontFamily: light.fonts.body[500],
      color: colors.brandLink,
    })
    const style = buttonStyle('Edit a copy')
    expect(style.minHeight).toBeGreaterThanOrEqual(44)
    expect(style.backgroundColor).toBeUndefined()
    expect(screen.getAllByTestId('edit-icon', { includeHiddenElements: true })[0].props.stroke).toBe(colors.brandLink)
  })

  it('draws the destructive tone in dangerOnBg', async () => {
    await render(
      <TextButton
        testID='delete'
        tone='destructive'
        icon={Pencil}
        label='Delete'
      />
    )

    expect(labelStyle('Delete').color).toBe(colors.dangerOnBg)
    expect(screen.getAllByTestId('delete-icon', { includeHiddenElements: true })[0].props.stroke).toBe(
      colors.dangerOnBg
    )
  })

  it('draws the muted tone in textMuted', async () => {
    await render(
      <TextButton
        tone='muted'
        label='Skip tour'
      />
    )

    expect(labelStyle('Skip tour').color).toBe(colors.textMuted)
  })

  it('dims when pressed, but not when disabled', async () => {
    await render(
      <>
        <TextButton
          label='Pressed'
          showPressed
        />
        <TextButton
          label='Disabled'
          showPressed
          disabled
        />
      </>
    )

    expect(buttonStyle('Pressed').opacity).toBeLessThan(1)
    expect(buttonStyle('Disabled').opacity).toBe(1)
  })

  it('counts presses in the Playground story', async () => {
    await render(<Playground />)

    await fireEvent.press(screen.getByRole('button'))

    expect(screen.getByText('Can’t select your file? · 1')).toBeTruthy()
  })

  it.each([
    ['Tones', Tones],
    ['States', States],
    ['WithoutIcon', WithoutIcon],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
  })
})
