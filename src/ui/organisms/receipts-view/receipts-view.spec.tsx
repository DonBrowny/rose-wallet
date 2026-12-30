import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './receipts-view.stories'

const { Playground, List, Empty, Loading, Failed, LongNarrow } = composeStories(stories)
const heard = () => talkBackStops(screen.container).map(({ name }) => name)
const NOTE =
  'Receipts are kept encrypted on this phone only. Android’s backup leaves them out, so a new phone won’t have them.'

it('lists the expenses by month with its year, and the note at the end (99)', async () => {
  const onOpenExpense = jest.fn()
  await render(<List onOpenExpense={onOpenExpense} />)
  expect(heard()).toEqual([
    'Back',
    'Receipts',
    'December 2026',
    'Kaveri Electronics, ₹5,539, Read from SMS, 12 Dec · 3 receipts',
    'Sanjeevani Pharmacy, ₹1,280, Typed in, 8 Dec · 1 receipt',
    'September 2026',
    'Nilgiri Home, ₹18,499, Read from statement, 21 Sep · 2 receipts',
    'March 2026',
    'Lakshmi Opticals, ₹6,200, Typed in, 3 Mar · 1 receipt',
    'November 2025',
    'Kaveri Electronics, ₹45,990, Read from SMS, 16 Nov · 2 receipts',
    NOTE,
  ])
  await fireEvent.press(screen.getByTestId('receipts-row-2'))
  expect(onOpenExpense).toHaveBeenCalledWith(13)
})

it('says where one is added when there is none (100)', async () => {
  await render(<Empty />)
  expect(heard()).toEqual([
    'Back',
    'Receipts',
    'No receipts yet',
    'Open an expense and tap Add a receipt to keep it for a warranty, a return or a claim.',
    NOTE,
  ])
})

it('shows skeleton rows while it loads, after a moment', async () => {
  await render(<Loading />)
  expect(heard()).toContain('Loading expenses')
  await screen.rerender(<Loading loadingDelay={5000} />)
  expect(screen.queryByText('No receipts yet')).toBeNull()
})

it('offers to try again when it fails', async () => {
  const onRetry = jest.fn()
  await render(<Failed onRetry={onRetry} />)
  expect(screen.getByText('Something went wrong')).toBeTruthy()
  expect(screen.queryByText(NOTE)).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalledTimes(1)
})

it('goes back', async () => {
  const onBack = jest.fn()
  await render(<Playground onBack={onBack} />)
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(onBack).toHaveBeenCalledTimes(1)
})

it('lets the day and the count go on to a second line, so that large text does not cut them', async () => {
  await render(<LongNarrow />)
  expect(screen.getByText('28 Sep · 5 receipts', { includeHiddenElements: true }).props.numberOfLines).toBe(2)
})

it('names a typed expense with no name by its category, and shows paise', async () => {
  await render(<LongNarrow />)
  expect(heard()).toEqual(
    expect.arrayContaining([
      'Health, ₹1,280, Typed in, 3 Sep · 1 receipt',
      expect.stringContaining('₹1,11,111.50, Read from SMS, 28 Sep · 5 receipts'),
      'February 2019',
    ])
  )
})
