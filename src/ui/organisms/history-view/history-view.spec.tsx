import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './history-view.stories'

const {
  Playground,
  SixMonths,
  FirstMonth,
  ThreeMonths,
  NoBudget,
  CurrentOver,
  LargeNarrow,
  Exporting,
  Empty,
  Loading,
  Failed,
} = composeStories(stories)

const hidden = { includeHiddenElements: true }

function rows() {
  return screen.getAllByTestId(/^history-month-\d$/).map((row) => row.props.accessibilityLabel)
}

describe('HistoryView', () => {
  it('shows the average of the six months and the budget', async () => {
    await render(<SixMonths />)

    expect(screen.getByRole('header', { name: 'History' })).toBeTruthy()
    expect(screen.getByText('Average monthly spend')).toBeTruthy()
    expect(screen.getByText('54,272')).toBeTruthy()
    expect(
      screen.getByLabelText('Average monthly spend, ₹54,272, Across the last 6 months · budget ₹60,000').props
        .accessible
    ).toBe(true)
    expect(screen.getByText('Across the last 6 months · budget ₹60,000')).toBeTruthy()
  })

  it('has a row for each month: its total, the change, the count and the difference from the budget', async () => {
    await render(<SixMonths />)

    expect(rows()).toEqual([
      'March 2026, ₹54,200 of ₹60,000, 96 expenses · under by ₹5,800',
      'April 2026, ₹61,840 of ₹60,000, 104 expenses · over by ₹1,840, ₹7,640 more than the month before',
      'May 2026, ₹49,300 of ₹60,000, 81 expenses · under by ₹10,700, ₹12,540 less than the month before',
      'June 2026, ₹58,750 of ₹60,000, 99 expenses · under by ₹1,250, ₹9,450 more than the month before',
      'July 2026, ₹63,120 of ₹60,000, 112 expenses · over by ₹3,120, ₹4,370 more than the month before',
      'August 2026, ₹38,420 of ₹60,000, In progress · 14 days left, ₹24,700 less than the month before',
    ])
    expect(screen.getByText('baseline')).toBeTruthy()
    expect(screen.getByText('+₹7,640')).toBeTruthy()
    expect(screen.getByText('−₹24,700')).toBeTruthy()
  })

  it('leaves out the fact about a category', async () => {
    await render(<SixMonths />)

    expect(screen.queryByText(/ran highest/)).toBeNull()
  })

  it('opens the month a row is for, and goes back', async () => {
    const onOpenMonth = jest.fn()
    const onBack = jest.fn()
    await render(
      <SixMonths
        onOpenMonth={onOpenMonth}
        onBack={onBack}
      />
    )

    await fireEvent.press(screen.getByTestId('history-month-1'))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(onOpenMonth).toHaveBeenCalledWith(2026, 3)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('says the history is held on this phone, and exports it from the link', async () => {
    const onExport = jest.fn()
    await render(<SixMonths onExport={onExport} />)

    expect(screen.getByText('Six months of history, held on this phone.', { exact: false })).toBeTruthy()
    await fireEvent.press(
      screen.getByRole('link', { name: 'Six months of history, held on this phone. Export as CSV' })
    )

    expect(onExport).toHaveBeenCalledTimes(1)
  })

  it('offers the export with fewer than six months too', async () => {
    await render(<FirstMonth />)

    expect(screen.getByRole('link', { name: 'Your history is held on this phone. Export as CSV' })).toBeTruthy()
  })

  it('says it is exporting, and does not start a second export', async () => {
    const onExport = jest.fn()
    await render(<Exporting onExport={onExport} />)

    const link = screen.getByRole('link', { name: 'Six months of history, held on this phone. Exporting…' })
    expect(link.props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(link)

    expect(onExport).not.toHaveBeenCalled()
  })

  it('offers the export from the empty state too: older expenses and money in are exported', async () => {
    const onExport = jest.fn()
    await render(<Empty onExport={onExport} />)

    expect(screen.getByText('No expenses in the last six months')).toBeTruthy()
    await fireEvent.press(screen.getByRole('link', { name: 'Your history is held on this phone. Export as CSV' }))

    expect(onExport).toHaveBeenCalledTimes(1)
  })

  it('has no export link without onExport', async () => {
    await render(<SixMonths onExport={undefined} />)

    expect(screen.queryByText(/Export/)).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('makes sense of a single month: no average, no comparison, one bar and what comes next', async () => {
    await render(<FirstMonth />)

    expect(screen.getByText('Spent this month')).toBeTruthy()
    expect(screen.queryByText('Average monthly spend')).toBeNull()
    expect(screen.getByText('38,420')).toBeTruthy()
    expect(screen.getByText('Average from next month · budget ₹60,000')).toBeTruthy()
    expect(screen.getAllByTestId(/^history-chart-bar-/, hidden)).toHaveLength(1)
    expect(screen.getByText('Each new month adds a bar, up to six', hidden)).toBeTruthy()
    expect(screen.queryByText('baseline')).toBeNull()
    expect(rows()).toEqual(['August 2026, ₹38,420 of ₹60,000, In progress · 14 days left'])
    expect(screen.getByText('Your history is held on this phone.', { exact: false })).toBeTruthy()
  })

  it('counts a month with nothing spent between two others', async () => {
    await render(<ThreeMonths />)

    expect(screen.getByText('26,807')).toBeTruthy()
    expect(screen.getByText('Across the last 3 months · budget ₹60,000')).toBeTruthy()
    expect(rows()[1]).toBe('July 2026, ₹0 of ₹60,000, No expenses, ₹42,000 less than the month before')
  })

  it('compares with nothing when there is no budget', async () => {
    await render(<NoBudget />)

    expect(screen.getByText('Across the last 6 months')).toBeTruthy()
    expect(rows()[1]).toBe('April 2026, ₹61,840, 104 expenses, ₹7,640 more than the month before')
    expect(screen.queryByText(/of ₹/)).toBeNull()
  })

  it('says how far the current month is over the budget', async () => {
    await render(<CurrentOver />)

    expect(screen.getByText('Over by ₹6,000 · 14 days left')).toBeTruthy()
    expect(screen.getByText('99 expenses · on budget')).toBeTruthy()
  })

  it('says when no month has an expense, instead of six empty bars', async () => {
    await render(<Empty />)

    expect(screen.getByText('No expenses in the last six months')).toBeTruthy()
    expect(screen.queryByTestId('history-chart', hidden)).toBeNull()
  })

  it('shows nothing while loading, then a skeleton after 300 ms', async () => {
    jest.useFakeTimers()
    try {
      await render(<Loading loadingDelay={undefined} />)
      expect(screen.queryByTestId('history-loading')).toBeNull()
      expect(screen.queryByTestId('history-empty')).toBeNull()

      await act(async () => jest.advanceTimersByTime(300))
      expect(screen.getByLabelText('Loading your history')).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })

  it('offers Try again when the months could not be loaded', async () => {
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Playground', Playground],
    ['LargeNarrow', LargeNarrow],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
