import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ChipInput } from './chip-input'
import * as stories from './chip-input.stories'
import { CHIP_INPUT_HEIGHT, CONFIRM_HIT_SLOP, CONFIRM_SIZE } from './chip-input.styles'

const { Playground, Empty, Typing, Confirm } = composeStories(stories)

const theme = light

function confirmButton() {
  return screen.getByRole('button', { name: 'Create category' })
}

describe('ChipInput', () => {
  it('draws a 44 high chip-shaped field: a 1.5 px brand edge on surface2', async () => {
    await render(
      <ChipInput
        testID='field'
        value=''
        onChangeText={jest.fn()}
        onConfirm={jest.fn()}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('field').props.style)).toMatchObject({
      height: CHIP_INPUT_HEIGHT,
      borderWidth: 1.5,
      borderColor: theme.colors.brand,
      backgroundColor: theme.colors.surface2,
      borderRadius: theme.radius.chip,
    })
  })

  it('types in the body style, with the placeholder in textSubtle', async () => {
    await render(
      <ChipInput
        value=''
        onChangeText={jest.fn()}
        onConfirm={jest.fn()}
      />
    )

    const input = screen.getByPlaceholderText('Category name')
    expect(StyleSheet.flatten(input.props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      color: theme.colors.textPrimary,
    })
    expect(input.props.placeholderTextColor).toBe(theme.colors.textSubtle)
  })

  it('passes typed text to onChangeText', async () => {
    const onChangeText = jest.fn()
    await render(
      <ChipInput
        value=''
        onChangeText={onChangeText}
        onConfirm={jest.fn()}
      />
    )

    await fireEvent.changeText(screen.getByLabelText('Category name'), 'Pets')

    expect(onChangeText).toHaveBeenCalledWith('Pets')
  })

  it('disables the confirm button while there is no name', async () => {
    const onConfirm = jest.fn()
    await render(
      <ChipInput
        value='   '
        onChangeText={jest.fn()}
        onConfirm={onConfirm}
      />
    )

    expect(confirmButton()).toBeDisabled()
    expect(StyleSheet.flatten(confirmButton().props.style).backgroundColor).toBe(theme.colors.actionDisabledBg)

    await fireEvent.press(confirmButton())
    await fireEvent(screen.getByLabelText('Category name'), 'submitEditing')

    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms the trimmed name with the confirm button, which is primary', async () => {
    const onConfirm = jest.fn()
    await render(
      <ChipInput
        value='  Pets '
        onChangeText={jest.fn()}
        onConfirm={onConfirm}
      />
    )

    expect(confirmButton()).toBeEnabled()
    expect(StyleSheet.flatten(confirmButton().props.style).backgroundColor).toBe(theme.colors.actionPrimaryBg)

    await fireEvent.press(confirmButton())

    expect(onConfirm).toHaveBeenCalledWith('Pets')
  })

  it("confirms from the keyboard's done key", async () => {
    const onConfirm = jest.fn()
    await render(
      <ChipInput
        value='Pets'
        onChangeText={jest.fn()}
        onConfirm={onConfirm}
      />
    )

    await fireEvent(screen.getByLabelText('Category name'), 'submitEditing')

    expect(onConfirm).toHaveBeenCalledWith('Pets')
  })

  it('gives the 36 dp confirm button a 44 dp touch target', async () => {
    await render(
      <ChipInput
        value='Pets'
        onChangeText={jest.fn()}
        onConfirm={jest.fn()}
      />
    )

    expect(confirmButton().props.hitSlop).toBe(CONFIRM_HIT_SLOP)
    expect(CONFIRM_SIZE + 2 * CONFIRM_HIT_SLOP).toBeGreaterThanOrEqual(44)
  })

  it('counts the characters against maxLength', async () => {
    await render(
      <ChipInput
        value='Grocery'
        onChangeText={jest.fn()}
        onConfirm={jest.fn()}
        maxLength={20}
      />
    )

    expect(screen.getByText('7/20')).toBeTruthy()
    expect(screen.getByLabelText('Category name').props.maxLength).toBe(20)
  })

  it('takes its own placeholder and confirm label', async () => {
    await render(
      <ChipInput
        value='Dairy'
        onChangeText={jest.fn()}
        onConfirm={jest.fn()}
        placeholder='Another category'
        confirmLabel='Add category'
      />
    )

    expect(screen.getByLabelText('Another category')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add category' })).toBeTruthy()
  })

  it('adds a chip and clears the field on confirm in the Confirm story', async () => {
    await render(<Confirm />)

    await fireEvent.changeText(screen.getByLabelText('Category name'), ' Dairy ')
    await fireEvent.press(confirmButton())

    expect(screen.getByRole('button', { name: 'Dairy' })).toBeSelected()
    expect(screen.getByLabelText('Category name').props.value).toBe('')
    expect(confirmButton()).toBeDisabled()
  })

  it.each([
    ['Playground', Playground],
    ['Empty', Empty],
    ['Typing', Typing],
    ['Confirm', Confirm],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
