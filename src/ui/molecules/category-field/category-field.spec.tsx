import { light } from '@/theme/light'
import { OTHER_LOOK } from '@/utils/category/category-look'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryField } from './category-field'
import * as stories from './category-field.stories'

const { Playground, States } = composeStories(stories)
const { colors } = light

describe('CategoryField', () => {
  it('is one button that TalkBack reads with its label and value, and opens the picker', async () => {
    const onPress = jest.fn()
    await render(
      <CategoryField
        testID='field'
        label='Category'
        value='Other'
        look={OTHER_LOOK}
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Category, Other' }))

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(StyleSheet.flatten(screen.getByTestId('field').props.style)).toMatchObject({
      height: 48,
      borderColor: colors.lineStrong,
      backgroundColor: colors.surface2,
    })
  })

  it('draws the small (26 dp) category tile, with radius.sm', async () => {
    await render(
      <CategoryField
        testID='field'
        label='Category'
        value='Other'
        look={OTHER_LOOK}
        onPress={jest.fn()}
      />
    )

    const tile = StyleSheet.flatten(screen.getByTestId('field-tile', { includeHiddenElements: true }).props.style)
    expect(tile).toMatchObject({ width: 26, height: 26, borderRadius: light.radius.sm })
  })

  it('keeps a long name on one line, and draws the pressed fill', async () => {
    await render(<States />)

    expect(screen.getByText('Subscriptions and memberships for the whole family').props.numberOfLines).toBe(1)
    const pressed = screen.getByRole('button', { name: 'Category, Rent & home' })
    expect(StyleSheet.flatten(pressed.props.style).backgroundColor).toBe(colors.statePressedBg)
  })

  it('counts taps in the playground', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button'))
    expect(screen.getByText('Other · 1')).toBeTruthy()
  })
})
