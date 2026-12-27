import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './scan-added-row.stories'

const { Playground, States } = composeStories(stories)

it('opens the expense, or moves it to the review', async () => {
  const onPress = jest.fn()
  const onAction = jest.fn()
  await render(
    <Playground
      onPress={onPress}
      onAction={onAction}
    />
  )
  await fireEvent.press(screen.getByRole('button', { name: 'Swiggy, ₹263, Food & dining, Today' }))
  expect([onPress, onAction].map(({ mock }) => mock.calls.length)).toEqual([1, 0])
  await fireEvent.press(screen.getByRole('button', { name: 'Move Swiggy, ₹263, to review' }))
  expect([onPress, onAction].map(({ mock }) => mock.calls.length)).toEqual([1, 1])
})

it('is two stops for TalkBack: the amount is read with the expense', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
    'Swiggy, ₹263, Food & dining, Today',
    'Move Swiggy, ₹263, to review',
  ])
})

it('is a skipped spend with Bring back, and nothing to open', async () => {
  const onAction = jest.fn()
  await render(
    <Playground
      onPress={undefined}
      action='bring-back'
      onAction={onAction}
    />
  )
  expect(talkBackStops(screen.container)).toMatchObject([
    { name: 'Swiggy, ₹263, Food & dining, Today', isPressable: false, states: [] },
    { name: 'Bring back Swiggy, ₹263', role: 'button' },
  ])
  await fireEvent.press(screen.getByText('Bring back'))
  expect(onAction).toHaveBeenCalledTimes(1)
})

it('shows each of its states', async () => {
  await render(<States />)
  expect(screen.getByText('₹1,23,45,678.90', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByText('Internet & phone · Sun, 16 Aug')).toBeTruthy()
})
