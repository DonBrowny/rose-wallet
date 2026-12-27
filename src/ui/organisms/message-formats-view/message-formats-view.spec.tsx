import { FORMATS, WALLET } from '@/gallery/sample-formats'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { answerMeasure } from '@/test-utils/answer-measure'
import * as stories from './message-formats-view.stories'

const {
  Playground,
  All,
  NeedsReview,
  InUse,
  Ignored,
  NoneInFilter,
  Rescanning,
  SmsOff,
  SmsOffEmpty,
  FirstScan,
  NotScanned,
  NotScannedWithFormats,
  Loading,
  Empty,
  Failed,
  Narrow,
  Tour,
  TourEmpty,
  TourNarrow,
} = composeStories(stories)

const cards = () => screen.queryAllByTestId(/^formats-card-\d+$/)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('MessageFormatsView', () => {
  it('sums up the messages and the formats, and says when it last scanned', async () => {
    await render(<All />)

    expect(screen.getByRole('header', { name: 'Message formats' })).toBeTruthy()
    expect(screen.getByText(/^1,284 messages grouped into 7 formats\./)).toBeTruthy()
    expect(screen.getByText('Last scanned 18 Aug, 6:02 AM')).toBeTruthy()
  })

  it.each([
    ['All 7', 7],
    ['Needs review 3', 3],
    ['In use 3', 3],
    ['Ignored 1', 1],
  ])('shows as many cards under a filter as its chip says: %s', async (chip, count) => {
    await render(<Playground />)

    await press(chip)

    expect(screen.getByRole('button', { name: chip })).toBeSelected()
    expect(cards()).toHaveLength(count)
  })

  it.each([
    ['needsReview', NeedsReview, 'Needs review'],
    ['inUse', InUse, 'In use'],
    ['ignored', Ignored, 'Ignored'],
  ])('shows only the formats of the filter %s', async (_, Story, status) => {
    await render(<Story />)

    for (const card of cards()) expect(card.props.accessibilityLabel).toContain(`, ${status}, `)
  })

  it('says so when a filter has nothing', async () => {
    await render(<NoneInFilter />)

    expect(screen.getByText('No ignored formats.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ignored 0' })).toBeSelected()
    expect(cards()).toHaveLength(0)
  })

  it('keeps the filters in one row that scrolls sideways', async () => {
    await render(<Narrow />)
    const row = screen.getByTestId('formats-filters')

    expect(row.props.horizontal).toBe(true)
    expect(within(row).getAllByRole('button')).toHaveLength(4)
    expect(StyleSheet.flatten(row.props.contentContainerStyle)).not.toHaveProperty('flexWrap')
  })

  it('opens the format of a card, rescans and goes back', async () => {
    const onOpen = jest.fn()
    const onRescan = jest.fn()
    const onBack = jest.fn()
    await render(
      <All
        onOpen={onOpen}
        onRescan={onRescan}
        onBack={onBack}
      />
    )

    await fireEvent.press(screen.getByTestId('formats-card-1'))
    await press('Rescan messages')
    await press('Back')

    expect(onOpen).toHaveBeenCalledWith(WALLET)
    expect(onRescan).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('keeps the list during a rescan, and does not start another', async () => {
    await render(<Rescanning />)

    expect(screen.getByText('Scanning your messages…')).toBeTruthy()
    expect(cards()).toHaveLength(FORMATS.length)
    expect(screen.getByRole('button', { name: 'Rescan messages' })).toBeDisabled()
  })

  it('keeps the list with SMS access off, says so, and asks for it', async () => {
    const onAllowSms = jest.fn()
    await render(<SmsOff onAllowSms={onAllowSms} />)

    expect(cards()).toHaveLength(FORMATS.length)
    await press('SMS access is off, New messages aren’t scanned until you allow it, Allow')
    expect(onAllowSms).toHaveBeenCalledTimes(1)
  })

  it('explains SMS access when there is nothing to show without it, and is not an error', async () => {
    const onAllowSms = jest.fn()
    await render(
      <SmsOffEmpty
        failed
        onAllowSms={onAllowSms}
      />
    )

    expect(screen.getByText('SMS access is off')).toBeTruthy()
    expect(screen.getByText(/^Rose finds formats by reading your bank messages on this phone\./)).toBeTruthy()
    expect(screen.queryByText('Something went wrong')).toBeNull()
    await press('Allow SMS access')
    expect(onAllowSms).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the first scan', FirstScan, 'Looking for formats in your messages'],
    ['loading', Loading, 'Loading your message formats'],
  ])('shows skeleton cards during %s', async (_, Story, label) => {
    await render(<Story />)

    expect(screen.getByLabelText(label)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rescan messages' })).toBeDisabled()
  })

  it('offers to scan when no message was scanned yet, with and without formats, and not beside SMS access off', async () => {
    const onRescan = jest.fn()
    await render(<NotScanned onRescan={onRescan} />)
    expect(screen.getByText('Scan your messages')).toBeTruthy()
    await press('Scan SMS')

    await render(<NotScannedWithFormats onRescan={onRescan} />)
    await press('Not scanned yet, Rose reads your messages only when you ask, Scan SMS')
    expect(onRescan).toHaveBeenCalledTimes(2)

    await screen.rerender(<NotScannedWithFormats scanning />)
    expect(screen.queryByTestId('formats-not-scanned')).toBeNull()
    await screen.rerender(<NotScannedWithFormats smsOff />)
    expect(screen.queryByTestId('formats-not-scanned')).toBeNull()
  })

  it('offers another scan when none were found', async () => {
    const onRescan = jest.fn()
    await render(<Empty onRescan={onRescan} />)

    expect(screen.getByText('No message formats yet')).toBeTruthy()
    await press('Scan SMS')
    expect(onRescan).toHaveBeenCalledTimes(1)
  })

  it('offers to try again after an error', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    expect(screen.queryByText(/pattern/i)).toBeNull()
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('counts large numbers', async () => {
    await render(<Narrow />)

    expect(screen.getByText(/^1,29,734 messages grouped into 8 formats\./)).toBeTruthy()
  })

  describe('the tip at the first format', () => {
    let stopMeasuring: () => void

    beforeEach(() => {
      stopMeasuring = answerMeasure({
        'formats-tour': { x: 0, y: 0, width: 412, height: 915 },
        'formats-card-0': { x: 20, y: 250, width: 372, height: 190 },
      })
    })

    afterEach(() => stopMeasuring())

    it('points at the first card, and says what a format is', async () => {
      await render(<Tour />)

      expect(StyleSheet.flatten(screen.getByTestId('formats-tour-ring').props.style)).toMatchObject({ top: 244 })
      expect(screen.getByText('1/2')).toBeTruthy()
      expect(screen.getByLabelText(/^Tip 1 of 2: About message formats/)).toBeTruthy()
      // Only the tip is left to TalkBack.
      expect(screen.queryByRole('button', { name: 'Rescan messages' })).toBeNull()
    })

    it('goes on, ends, and opens the format it points at', async () => {
      const tour = { onNext: jest.fn(), onEnd: jest.fn() }
      const onOpen = jest.fn()
      await render(
        <Tour
          tour={tour}
          onOpen={onOpen}
        />
      )

      await press('Next')
      expect(tour.onNext).toHaveBeenCalledTimes(1)
      expect(tour.onEnd).not.toHaveBeenCalled()
      await press('Skip')
      expect(tour.onEnd).toHaveBeenCalledTimes(1)
      expect(onOpen).not.toHaveBeenCalled()

      await fireEvent.press(screen.getByTestId('formats-tour-anchor'))
      expect(tour.onEnd).toHaveBeenCalledTimes(2)
      expect(onOpen).toHaveBeenCalledWith(FORMATS[0])
    })

    it('waits for a format', async () => {
      await render(<TourEmpty />)

      expect(screen.queryByTestId('formats-tour')).toBeNull()
      expect(screen.getByRole('button', { name: 'Scan SMS' })).toBeTruthy()
    })

    it('renders at 360 dp wide', async () => {
      await render(<TourNarrow />)

      expect(screen.getByTestId('formats-tour-tip')).toBeTruthy()
    })
  })
})
