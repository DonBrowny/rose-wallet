import { light } from '@/theme/light'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryOption } from './category-option'
import * as stories from './category-option.stories'

const { Playground, States, Multiple } = composeStories(stories)
const { colors } = light

describe('CategoryOption', () => {
  it('is a radio that TalkBack reads by name, with its state', async () => {
    const onPress = jest.fn()
    await render(
      <CategoryOption
        name='Groceries'
        look={tokenLook(CATEGORIES.grocery)}
        onPress={onPress}
      />
    )

    const option = screen.getByRole('radio', { name: 'Groceries' })
    expect(option.props.accessibilityState).toEqual({ checked: false })
    await fireEvent.press(option)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('draws the chosen option with a brand edge and a check, and the others with a hairline', async () => {
    await render(<States />)

    const chosen = StyleSheet.flatten(screen.getByTestId('category-option-chosen').props.style)
    expect(chosen).toMatchObject({ borderColor: colors.brand, borderWidth: 2, backgroundColor: colors.surfaceSelected })
    expect(screen.getByTestId('category-option-chosen-check')).toBeTruthy()
    const resting = StyleSheet.flatten(screen.getByRole('radio', { name: 'Food & dining' }).props.style)
    expect(resting).toMatchObject({ borderColor: colors.lineDefault, borderWidth: 1, backgroundColor: colors.surface1 })
    const pressed = StyleSheet.flatten(screen.getByRole('radio', { name: 'Transport' }).props.style)
    expect(pressed.backgroundColor).toBe(colors.statePressedBg)
  })

  it('keeps the same outer size when chosen: the padding gives up the thicker edge', async () => {
    await render(<States />)

    const chosen = StyleSheet.flatten(screen.getByTestId('category-option-chosen').props.style)
    const resting = StyleSheet.flatten(screen.getByRole('radio', { name: 'Food & dining' }).props.style)
    expect(chosen.paddingTop + chosen.borderWidth).toBe(resting.paddingTop + resting.borderWidth)
    expect(chosen.paddingHorizontal + chosen.borderWidth).toBe(resting.paddingHorizontal + resting.borderWidth)
  })

  it('lets a long name wrap to two lines, and hyphenates a word wider than the tile', async () => {
    await render(<States />)
    expect(screen.getByText('Entertainment').props.numberOfLines).toBe(2)
    expect(screen.getByText('Entertainment').props.android_hyphenationFrequency).toBe('normal')
  })

  it('turns on and off in the playground', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    expect(screen.getByRole('radio', { name: 'Groceries' }).props.accessibilityState).toEqual({ checked: true })
  })

  it('is a checkbox when several can be chosen', async () => {
    await render(<Multiple />)

    const chosen = screen.getByRole('checkbox', { name: 'Food & dining' })
    expect(chosen.props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByTestId('category-option-multiple-chosen-check')).toBeTruthy()
    expect(StyleSheet.flatten(chosen.props.style).opacity).toBe(1)
  })

  it('fades a dimmed option, says it is disabled and ignores a tap', async () => {
    const onPress = jest.fn()
    await render(
      <CategoryOption
        testID='dimmed'
        name='Shopping'
        look={tokenLook(CATEGORIES.shop)}
        multiple
        dimmed
        onPress={onPress}
      />
    )

    const option = screen.getByTestId('dimmed')
    expect(option.props.accessibilityState).toEqual({ checked: false, disabled: true })
    expect(StyleSheet.flatten(option.props.style).opacity).toBe(0.55)
    await fireEvent.press(option)
    expect(onPress).not.toHaveBeenCalled()
  })
})
