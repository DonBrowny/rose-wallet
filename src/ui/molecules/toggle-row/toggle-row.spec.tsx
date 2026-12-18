import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ToggleRow } from './toggle-row'
import * as stories from './toggle-row.stories'
import { TOGGLE_ROW_MIN_HEIGHT } from './toggle-row.styles'

const { Playground, OnOff, States, Plain } = composeStories(stories)

const label = 'Also use for all expenses from SUNRISE DAIRY'
const description = '6 past expenses, and new ones as they arrive'

describe('ToggleRow', () => {
  it('is one switch for TalkBack, with its label, second line and state', async () => {
    await render(
      <ToggleRow
        label={label}
        description={description}
        value={false}
        onValueChange={jest.fn()}
      />
    )

    const row = screen.getByRole('switch', { name: `${label}, ${description}` })
    expect(row.props.accessibilityState).toMatchObject({ checked: false, disabled: false })
    // The toggle inside does not speak for itself.
    expect(screen.getAllByRole('switch')).toHaveLength(1)
  })

  it('switches on a tap anywhere on the row', async () => {
    const onValueChange = jest.fn()
    await render(
      <ToggleRow
        label={label}
        value={false}
        onValueChange={onValueChange}
      />
    )

    await fireEvent.press(screen.getByRole('switch'))

    expect(onValueChange).toHaveBeenCalledWith(true)
  })

  it('does not switch when disabled', async () => {
    const onValueChange = jest.fn()
    await render(
      <ToggleRow
        label={label}
        value
        onValueChange={onValueChange}
        disabled
      />
    )

    await fireEvent.press(screen.getByRole('switch'))

    expect(onValueChange).not.toHaveBeenCalled()
    expect(StyleSheet.flatten(screen.getByText(label, { includeHiddenElements: true }).props.style).color).toBe(
      light.colors.actionDisabledFg
    )
  })

  it('draws the label in body medium and the second line in meta, textSubtle', async () => {
    await render(
      <ToggleRow
        label={label}
        description={description}
        value={false}
        onValueChange={jest.fn()}
      />
    )

    expect(StyleSheet.flatten(screen.getByText(label, { includeHiddenElements: true }).props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      fontFamily: light.fonts.body[500],
      color: light.colors.textPrimary,
    })
    expect(
      StyleSheet.flatten(screen.getByText(description, { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: light.colors.textSubtle,
    })
  })

  it('sits in a surface1 card at least 56 high by default, and drops the card when not framed', async () => {
    const { rerender } = await render(
      <ToggleRow
        testID='row'
        label={label}
        value={false}
        onValueChange={jest.fn()}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('row').props.style)).toMatchObject({
      minHeight: TOGGLE_ROW_MIN_HEIGHT,
      backgroundColor: light.colors.surface1,
      borderColor: light.colors.lineDefault,
      borderRadius: light.radius.md,
    })

    await rerender(
      <ToggleRow
        testID='row'
        label={label}
        value={false}
        onValueChange={jest.fn()}
        framed={false}
      />
    )

    const plain = StyleSheet.flatten(screen.getByTestId('row').props.style)
    expect(plain.backgroundColor).toBeUndefined()
    expect(plain.borderWidth).toBeUndefined()
    expect(plain.minHeight).toBe(44)
  })

  it('shows the toggle in the row’s state', async () => {
    await render(
      <ToggleRow
        testID='row'
        label={label}
        value
        onValueChange={jest.fn()}
      />
    )

    expect(
      StyleSheet.flatten(screen.getByTestId('row-toggle', { includeHiddenElements: true }).props.style).backgroundColor
    ).toBe(light.colors.brand)
  })

  it('fills with statePressedBg when pressed', async () => {
    await render(
      <ToggleRow
        testID='row'
        label={label}
        value={false}
        onValueChange={jest.fn()}
        showPressed
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('row').props.style).backgroundColor).toBe(light.colors.statePressedBg)
  })

  it.each([
    ['Playground', Playground],
    ['OnOff', OnOff],
    ['States', States],
    ['Plain', Plain],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
