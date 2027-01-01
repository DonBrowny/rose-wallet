import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './scan-due-banner.stories'

const { Playground, Counts } = composeStories(stories)

describe('ScanDueBanner', () => {
  it('says when the last scan was, and offers the scan and Not now', async () => {
    const onScan = jest.fn()
    const onLater = jest.fn()
    await render(
      <Playground
        testID='due'
        onScan={onScan}
        onLater={onLater}
      />
    )

    expect(talkBackStops(screen.container).map(({ name }) => name)).toEqual([
      'Last scan was 5 days ago, Spends in your bank messages since then aren’t counted yet.',
      'Scan SMS',
      'Not now',
    ])

    await fireEvent.press(screen.getByTestId('due-scan'))
    expect(onScan).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('due-later'))
    expect(onLater).toHaveBeenCalledTimes(1)
  })

  it('never names an amount, a shop or a count of spends', async () => {
    await render(<Playground />)

    expect(screen.queryByText(/₹|\d+ spends?/)).toBeNull()
  })

  it('draws the longest count', async () => {
    await render(<Counts />)

    expect(screen.getByText('Last scan was over a year ago')).toBeTruthy()
  })
})
