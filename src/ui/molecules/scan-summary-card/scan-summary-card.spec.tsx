import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './scan-summary-card.stories'

const { Playground, States } = composeStories(stories)

describe('ScanSummaryCard', () => {
  it('says how many messages are in how many formats, and when they were scanned', async () => {
    await render(<Playground />)

    expect(
      screen.getByText(
        '1,284 messages grouped into 7 formats. Confirm a format once and every future message in it is read the same way.'
      )
    ).toBeTruthy()
    expect(screen.getByText('Last scanned 18 Aug, 6:02 AM')).toBeTruthy()
  })

  it('says that it is scanning in place of the time', async () => {
    await render(<Playground scanning />)

    expect(screen.getByText('Scanning your messages…')).toBeTruthy()
    expect(screen.queryByText(/Last scanned/)).toBeNull()
  })

  it('leaves the scan line out before the first scan', async () => {
    await render(<Playground lastScanned={undefined} />)

    expect(screen.queryByText(/scann/i)).toBeNull()
  })

  it('renders every state', async () => {
    await render(<States />)

    expect(screen.getByText(/^1 message grouped into 1 format\./)).toBeTruthy()
  })
})
