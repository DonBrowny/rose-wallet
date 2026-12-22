import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { NewCategoryOption } from './new-category-option'
import * as stories from './new-category-option.stories'

const { Playground, Pressed } = composeStories(stories)

describe('NewCategoryOption', () => {
  it('is a dashed button named "New category"', async () => {
    const onPress = jest.fn()
    await render(
      <NewCategoryOption
        testID='new'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'New category' }))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(StyleSheet.flatten(screen.getByTestId('new').props.style)).toMatchObject({
      borderStyle: 'dashed',
      borderColor: light.colors.lineStrong,
      minHeight: 72,
    })
    expect(StyleSheet.flatten(screen.getByText('New').props.style).color).toBe(light.colors.brandLink)
  })

  it('fills with statePressedBg when held down', async () => {
    await render(
      <NewCategoryOption
        testID='new'
        onPress={jest.fn()}
        showPressed
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('new').props.style).backgroundColor).toBe(light.colors.statePressedBg)
  })

  it.each([
    ['Playground', Playground],
    ['Pressed', Pressed],
  ])('renders the %s story', async (_name, Story) => {
    await render(<Story />)
    expect(screen.getAllByText('New').length).toBeGreaterThan(0)
  })
})
