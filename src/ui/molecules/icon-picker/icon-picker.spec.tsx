import { light } from '@/theme/light'
import { PICKER_ICONS } from '@/utils/category/category-icons'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { IconPicker } from './icon-picker'
import * as stories from './icon-picker.stories'

const { Playground, IconChosen, LetterChosen, BuiltIn, Narrow } = composeStories(stories)
const { colors } = light

function cellStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('radio', { name }).props.style)
}

describe('IconPicker', () => {
  it('offers the letter and the nineteen icons of 73, the chosen one checked', async () => {
    await render(<IconChosen />)

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(1 + PICKER_ICONS.length)
    expect(radios[0].props.accessibilityLabel).toBe('Letter')
    expect(radios[1].props.accessibilityLabel).toBe('Paw print')
    expect(screen.getByRole('radio', { name: 'Paw print' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: 'Letter' }).props.accessibilityState).toEqual({ checked: false })
  })

  it('draws the chosen cell with a 2 px brand edge, the others with a hairline, and the pressed fill', async () => {
    await render(<LetterChosen />)

    expect(cellStyle('Letter')).toMatchObject({
      borderWidth: 2,
      borderColor: colors.brand,
      backgroundColor: colors.surfaceSelected,
    })
    expect(cellStyle('Coffee')).toMatchObject({
      borderWidth: 1,
      borderColor: colors.lineDefault,
      backgroundColor: colors.surface1,
    })
    expect(cellStyle('Bone').backgroundColor).toBe(colors.statePressedBg)
  })

  it('gives null for the letter and the key for an icon', async () => {
    const onChange = jest.fn()
    await render(
      <IconPicker
        letter={{ kind: 'letter', letter: 'P', slot: 6 }}
        icons={PICKER_ICONS}
        value='pizza'
        onChange={onChange}
      />
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Letter' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Airplane' }))
    expect(onChange.mock.calls).toEqual([[null], ['plane']])
  })

  it('offers a built-in category its own icon after the letter', async () => {
    await render(<BuiltIn />)

    const radios = screen.getAllByRole('radio')
    expect(radios[1].props.accessibilityLabel).toBe('Fork and knife')
    expect(radios[1].props.accessibilityState).toEqual({ checked: true })
  })

  it('moves the choice in the playground, and fits 360 dp', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Music notes' }))
    expect(screen.getByRole('radio', { name: 'Music notes' }).props.accessibilityState).toEqual({ checked: true })

    await render(<Narrow />)
    expect(screen.getAllByRole('radio')).toHaveLength(20)
  })
})
