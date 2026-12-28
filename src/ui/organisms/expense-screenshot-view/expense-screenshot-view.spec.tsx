import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './expense-screenshot-view.stories'

const { Playground, Whole, Removing, RemoveQuestion } = composeStories(stories)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

it('shows the image, where it is kept and when it goes (83)', async () => {
  await render(<Whole />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({ name: 'Back', role: 'button' }),
    expect.objectContaining({ name: 'Screenshot', role: 'header' }),
    expect.objectContaining({ name: 'Remove screenshot', role: 'button' }),
    expect.objectContaining({
      name: 'The whole screenshot: Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM',
      role: 'image',
    }),
    expect.objectContaining({
      name: 'Kept encrypted on this phone. It goes when you delete the expense, and a CSV export leaves it out.',
    }),
  ])
  expect(screen.getByTestId('expense-screenshot-image')).toHaveStyle({ aspectRatio: 1080 / 1680 })
})

it('calls back for Back and the bin, and asks nothing by itself', async () => {
  const onBack = jest.fn()
  const onRemove = jest.fn()
  await render(
    <Whole
      onBack={onBack}
      onRemove={onRemove}
    />
  )
  await press('Back')
  await press('Remove screenshot')
  expect(onBack).toHaveBeenCalledTimes(1)
  expect(onRemove).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Remove the screenshot?')).toBeNull()
})

it('asks before it removes, and says that the expense stays (84)', async () => {
  const onCancelRemove = jest.fn()
  const onConfirmRemove = jest.fn()
  await render(
    <Removing
      amount={111111.5}
      onCancelRemove={onCancelRemove}
      onConfirmRemove={onConfirmRemove}
    />
  )
  expect(screen.getByText('Remove the screenshot?')).toBeTruthy()
  expect(
    screen.getByText('The ₹1,11,111.50 expense stays. The image is deleted from Rose and can’t be brought back.')
  ).toBeTruthy()

  await press('Cancel')
  expect(onCancelRemove).toHaveBeenCalledTimes(1)
  expect(onConfirmRemove).not.toHaveBeenCalled()
  await press('Remove')
  expect(onConfirmRemove).toHaveBeenCalledTimes(1)
})

it('works in the gallery', async () => {
  await render(<Playground />)
  await press('Remove screenshot')
  await press('Cancel')
  expect(screen.queryByText('Remove the screenshot?')).toBeNull()
  await press('Remove screenshot')
  await press('Remove')
  expect(screen.getByText('Removed')).toBeTruthy()
})

it('draws the question on its own', async () => {
  await render(<RemoveQuestion />)
  expect(
    screen.getByText('The ₹480 expense stays. The image is deleted from Rose and can’t be brought back.')
  ).toBeTruthy()
})
