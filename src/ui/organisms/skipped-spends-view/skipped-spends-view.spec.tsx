import { SPENDS } from '@/gallery/sample-spends'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './skipped-spends-view.stories'

const { List, Narrow, Empty, Loading, Failed } = composeStories(stories)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

it('lists the spends as the scan’s result does, each with a Bring back that names it', async () => {
  const onBringBack = jest.fn()
  await render(<List onBringBack={onBringBack} />)
  expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
    'Back',
    'Skipped spends',
    'Swiggy Instamart, ₹642, Groceries, Today',
    'Bring back Swiggy Instamart, ₹642',
    'Apollo Pharmacy, ₹385, Health, Today',
    'Bring back Apollo Pharmacy, ₹385',
    'PVR Cinemas, ₹940, Entertainment, Yesterday',
    'Bring back PVR Cinemas, ₹940',
  ])
  await press('Bring back Apollo Pharmacy, ₹385')
  expect(onBringBack).toHaveBeenCalledWith(SPENDS[1])
})

it('names one with no merchant as the review does, and shows long ones whole amounts', async () => {
  await render(<Narrow />)
  expect(screen.getByRole('button', { name: 'Bring back Unknown, ₹99.50' })).toBeTruthy()
  expect(screen.getByText('₹1,23,45,678.90', { includeHiddenElements: true })).toBeTruthy()
})

it('leads back to the review once it is empty', async () => {
  const onReview = jest.fn()
  await render(<Empty onReview={onReview} />)
  expect(screen.getByText('Nothing skipped')).toBeTruthy()
  await press('Back to review')
  expect(onReview).toHaveBeenCalledTimes(1)
})

it('says that it loads, and tries again after a failed read', async () => {
  await render(<Loading />)
  expect(screen.getByLabelText('Loading skipped spends')).toBeTruthy()

  const onRetry = jest.fn()
  await render(<Failed onRetry={onRetry} />)
  await press('Try again')
  expect(onRetry).toHaveBeenCalledTimes(1)
})
