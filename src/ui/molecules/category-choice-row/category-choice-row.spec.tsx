import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './category-choice-row.stories'

const { Playground, States } = composeStories(stories)

it('is one button, at least 44 dp high, that says the category, why, and what it does', async () => {
  const onPress = jest.fn()
  await render(<Playground onPress={onPress} />)
  const row = screen.getByRole('button', { name: 'Category, Food & dining, Your usual for this merchant' })

  expect(row).toHaveStyle({ minHeight: 56 })
  expect(row.props.accessibilityHint).toBe('Changes the category')
  await fireEvent.press(row)
  expect(onPress).toHaveBeenCalledTimes(1)
})

it('fills when pressed', async () => {
  await render(<Playground showPressed />)
  expect(screen.getByRole('button')).toHaveStyle({ backgroundColor: light.colors.statePressedBg })
})

it('gives a long name the lines it needs, and says nothing about a reason it has not', async () => {
  await render(<States />)
  expect(screen.getByText(/^Weekend trips with the whole family/).props.numberOfLines).toBeUndefined()
  expect(screen.getByRole('button', { name: 'Category, Uncategorized' })).toBeTruthy()
})
