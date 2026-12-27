import { MORE_SWIGGY } from '@/gallery/sample-more-spends'
import { NOW } from '@/gallery/sample-spends'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { MoreSpendsCard, moreSpendsActions } from './more-spends-card'
import * as stories from './more-spends-card.stories'

const { Playground, List, Long } = composeStories(stories)

describe('MoreSpendsCard', () => {
  it('says how many, from whom, what they cost, where they go, and shows the newest', async () => {
    await render(<Playground />)
    expect(screen.getByText('9 more from Swiggy')).toBeTruthy()
    expect(screen.getByText('₹3,870 in total')).toBeTruthy()
    expect(screen.getByText('Food & dining')).toBeTruthy()
    expect(screen.getByText('Today, 1:12 PM')).toBeTruthy()
    expect(screen.getByText('Yesterday, 8:40 PM')).toBeTruthy()
    expect(screen.getByText('Sun, 16 Aug, 9:05 PM')).toBeTruthy()
    expect(screen.getByText('₹356.50')).toBeTruthy()
    expect(screen.getByText('and 6 more')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('names the amount when it is about one only, and leaves out “and more” when all are shown', async () => {
    await render(<List />)
    expect(screen.getByText('3 more of ₹799 from Amazon Pay')).toBeTruthy()
    expect(screen.getByText('2 more from Swiggy')).toBeTruthy()
    expect(screen.queryByText(/^and /)).toBeNull()
  })

  it('has its buttons in the list, named for TalkBack', async () => {
    const onOneByOne = jest.fn()
    const onAddAll = jest.fn()
    await render(
      <MoreSpendsCard
        offer={MORE_SWIGGY}
        now={NOW}
        actions={moreSpendsActions(MORE_SWIGGY, onOneByOne, onAddAll)}
      />
    )
    expect(screen.getByText('Add 9')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'One by one, Swiggy' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Add 9 from Swiggy' }))
    expect(onOneByOne).toHaveBeenCalledTimes(1)
    expect(onAddAll).toHaveBeenCalledTimes(1)
  })

  it('groups large counts, and shows whole amounts and names', async () => {
    await render(<Long />)
    expect(screen.getByText(/^1,125 more from The Very Long Name .* Private Limited$/)).toBeTruthy()
    expect(screen.getByText('₹12,34,56,789.50 in total')).toBeTruthy()
    expect(screen.getByText(/^Weekend trips/)).toBeTruthy()
    expect(screen.getByText('and 1,122 more')).toBeTruthy()
    expect(screen.getByText('Add 1,125')).toBeTruthy()
  })

  it('is read by TalkBack as one heading, then each spend with its amount', async () => {
    await render(<Playground />)
    expect(talkBackStops(screen.container).slice(0, 2)).toEqual([
      expect.objectContaining({ name: '9 more from Swiggy. ₹3,870 in total. Category Food & dining' }),
      expect.objectContaining({ name: 'Today, 1:12 PM, ₹263' }),
    ])
  })
})
