import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { MORE_SWIGGY } from '@/gallery/sample-more-spends'
import { SPENDS } from '@/gallery/sample-spends'
import { layOutCard } from '@/test-utils/swipe'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './sms-review-view.stories'

const {
  Playground,
  Cards,
  UnknownCard,
  List,
  NothingNew,
  NotScanned,
  Added,
  ClearCanUndo,
  Loading,
  LoadingList,
  SmsOff,
  SmsOffList,
  SmsOffEmpty,
  Failed,
  InboxFailedCanUndo,
  Narrow,
  NarrowList,
  NamingCategory,
  CategoryCreated,
  ManyCategories,
  SearchingCategory,
  MoreSpends,
} = composeStories(stories)

const PETS = { id: 40, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } } as const

function renderView(element: ReactElement) {
  return render(element, { wrapper: GestureHandlerRootView })
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const undo = () => screen.getByRole('button', { name: 'Undo' })

describe('SmsReviewView', () => {
  it('counts what is left, and has nothing to undo at first', async () => {
    await renderView(<Cards />)
    expect(screen.getByRole('header', { name: 'Review detected spends' })).toBeTruthy()
    expect(screen.getByTestId('review-count')).toHaveTextContent('3 left')
    expect(undo()).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Card view' })).toBeChecked()
  })

  it('adds, skips and takes back the last one', async () => {
    await renderView(<Playground />)
    await layOutCard('review-card')
    await press('Add')
    await waitFor(() => expect(screen.getByTestId('review-count')).toHaveTextContent('2 left'))
    expect(screen.getByText('Apollo Pharmacy')).toBeTruthy()

    await press('Undo')
    expect(screen.getByTestId('review-count')).toHaveTextContent('3 left')
    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    expect(undo()).toBeDisabled()
  })

  describe('the buttons', () => {
    /** The views a view lies in, the nearest first. */
    function ancestors(testID: string) {
      const found = []
      for (let node = screen.getByTestId(testID).parent; node; node = node.parent) found.push(node)
      return found
    }
    const isInScroll = (testID: string) => ancestors(testID).some(({ type }) => type === 'RCTScrollView')

    it.each([
      ['Skip and Add', <Narrow key='spend' />, ['review-skip', 'review-add'], 'review-category-1'],
      [
        'the answers to an offer',
        <MoreSpends key='offer' />,
        ['review-more-one-by-one', 'review-more-add'],
        'review-more',
      ],
    ])('are pinned under what scrolls: %s', async (_, story, buttons, content) => {
      await renderView(story)
      expect(isInScroll(content)).toBe(true)
      for (const button of buttons) expect(isInScroll(button)).toBe(false)
    })

    it('are not there once nothing is left, nor in the list, where each spend has its own', async () => {
      await renderView(<ClearCanUndo />)
      expect(screen.queryByTestId('review-actions')).toBeNull()
      await renderView(<List />)
      expect(screen.queryByTestId('review-actions')).toBeNull()
    })
  })

  it('has an offer come before the question about the next spend’s merchant', async () => {
    const likeness = { merchantLikeness: () => ({ name: 'Swiggy', confirmed: false }) }
    await renderView(<MoreSpends {...likeness} />)
    expect(screen.getByText('9 more from Swiggy')).toBeTruthy()
    expect(screen.queryByTestId('review-merchant')).toBeNull()
    await screen.rerender(
      <MoreSpends
        {...likeness}
        offers={[]}
      />
    )
    expect(screen.getByTestId('review-merchant')).toBeTruthy()
  })

  it('starts each card from its top, wherever the last one was scrolled to', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    await renderView(<Cards />)
    scrollTo.mockClear()
    await screen.rerender(<Cards canUndo />)
    expect(scrollTo).not.toHaveBeenCalled()
    await screen.rerender(<Cards offers={[MORE_SWIGGY]} />)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    await screen.rerender(<Cards spends={SPENDS.slice(1)} />)
    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false })
  })

  it('shows the same queue as a list, each with its own category', async () => {
    await renderView(<Playground />)
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(3)

    await press('Category for Apollo Pharmacy, Health')
    await fireEvent.press(screen.getByTestId('recategorise-option-5'))
    await press('Move to Shopping')
    expect(screen.getByLabelText('Category for Apollo Pharmacy, Shopping')).toBeTruthy()
    expect(screen.getByLabelText('Category for Swiggy Instamart, Groceries')).toBeTruthy()

    await press(/^Skip Apollo Pharmacy/)
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(2)
  })

  it('keeps a message in the list open while other spends go and come back, and opens no other', async () => {
    const open = () =>
      screen
        .getAllByRole('button', { name: /^Message, / })
        .filter(({ props }) => props.accessibilityState.expanded)
        .map(({ props }) => props.accessibilityLabel.match(/to (.*)\. Ref/)[1])
    await renderView(<Playground mode='list' />)
    expect(open()).toEqual([])
    await press(/^Message, .*APOLLO/)
    expect(open()).toEqual(['APOLLO PHARM'])

    // The spend above it goes, then the one below.
    await press(/^Skip Swiggy Instamart/)
    expect(open()).toEqual(['APOLLO PHARM'])
    await act(() => new Promise((resolve) => setTimeout(resolve, TAP_PAUSE)))
    await press(/^Add PVR Cinemas/)
    expect(open()).toEqual(['APOLLO PHARM'])

    // Its own row goes to nobody else.
    await act(() => new Promise((resolve) => setTimeout(resolve, TAP_PAUSE)))
    await press(/^Message, .*APOLLO/)
    expect(open()).toEqual([])
  })

  it('opens no message when the spend of the open one goes and the next takes its row', async () => {
    await renderView(<Playground mode='list' />)
    await press(/^Message, .*SWIGGY/)
    await press(/^Skip Swiggy Instamart/)
    expect(screen.getAllByRole('button', { name: /^Message, / }).map(({ props }) => props.accessibilityState)).toEqual([
      expect.objectContaining({ expanded: false }),
      expect.objectContaining({ expanded: false }),
    ])
  })

  describe('the message formats that need review', () => {
    const banner = () => screen.queryByTestId('review-formats')

    it.each([
      ['a queue that is done', ClearCanUndo],
      ['a scan that found nothing', NothingNew],
    ])('are led to after %s, under the one filled button', async (_, Story) => {
      const onOpenFormats = jest.fn()
      await renderView(
        <Story
          skipped={4}
          onOpenFormats={onOpenFormats}
        />
      )
      const stops = talkBackStops(screen.container).map(({ name }) => name)
      expect(stops.slice(-3)).toEqual([
        'Back to home',
        '3 message formats to review, Rose can then add spends by itself when sure',
        'Skipped spends, 4',
      ])
      await press(/^3 message formats to review/)
      expect(onOpenFormats).toHaveBeenCalledTimes(1)
    })

    it.each([1, 1250])('are counted: %s', async (count) => {
      await renderView(<NothingNew formatsToReview={count} />)
      const title = count === 1 ? '1 message format to review' : '1,250 message formats to review'
      expect(screen.getByText(title)).toBeTruthy()
    })

    it('say when a format in use can’t read its newest messages, and count it with the others (#283)', async () => {
      const onOpenFormats = jest.fn()
      await renderView(
        <NothingNew
          formatsToReview={0}
          formatsToTeach={1}
          onOpenFormats={onOpenFormats}
        />
      )
      expect(talkBackStops(screen.container).map(({ name }) => name)).toContain(
        '1 message format to teach again, Rose can’t read its newest messages'
      )
      await press(/^1 message format to teach again/)
      expect(onOpenFormats).toHaveBeenCalledTimes(1)

      await renderView(
        <NothingNew
          formatsToReview={2}
          formatsToTeach={1}
        />
      )
      expect(screen.getByText('3 message formats to review')).toBeTruthy()
      expect(screen.getByText('1 can’t read its newest messages')).toBeTruthy()
    })

    it.each([0, undefined])('have no banner when there are none (%s)', async (count) => {
      await renderView(<NothingNew formatsToReview={count} />)
      expect(banner()).toBeNull()
    })

    it.each([
      ['over the cards', Cards],
      ['over the list', List],
      ['before a scan', NotScanned],
      ['while it loads', Loading],
      ['without SMS access', SmsOffEmpty],
      ['when the queue could not be read', Failed],
      ['when the new messages could not be read', InboxFailedCanUndo],
    ])('have none %s', async (_, Story) => {
      await renderView(<Story />)
      expect(banner()).toBeNull()
    })
  })

  it('says when nothing is left, in both views, and leads home', async () => {
    const onHome = jest.fn()
    await renderView(
      <ClearCanUndo
        mode='list'
        onHome={onHome}
      />
    )
    expect(screen.getByText('0 left')).toBeTruthy()
    expect(screen.getByRole('header', { name: 'Queue clear' })).toBeTruthy()
    expect(screen.getByText('Nothing left to review.')).toBeTruthy()
    // In the middle, under the words (15). A Button lies at the start of its parent on its own.
    expect(StyleSheet.flatten(screen.getByTestId('review-home').props.style).alignSelf).toBe('center')
    await press('Back to home')
    expect(onHome).toHaveBeenCalledTimes(1)
  })

  it('has TalkBack hear each card that comes on top, and the count is not read a second time', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    announce.mockClear()
    await renderView(<Playground />)
    await layOutCard('review-card')
    expect(announce).not.toHaveBeenCalled()
    await press('Skip')
    await waitFor(() => expect(screen.getByTestId('review-count')).toHaveTextContent('2 left'))
    await press('Undo')
    expect(announce.mock.calls.flat()).toEqual(['Apollo Pharmacy, ₹385. 2 left', 'Swiggy Instamart, ₹642. 3 left'])
    expect(screen.getByTestId('review-count').props.accessibilityLiveRegion).toBeUndefined()
  })

  it('has TalkBack hear that nothing is left, or why it can’t say so', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    await renderView(<UnknownCard />)
    announce.mockClear()
    await screen.rerender(<ClearCanUndo />)
    expect(announce.mock.calls.flat()).toEqual(['Queue clear. Nothing left to review.'])
    await screen.rerender(<UnknownCard inboxFailed />)
    announce.mockClear()
    await screen.rerender(<InboxFailedCanUndo />)
    expect(announce.mock.calls.flat()).toEqual(['0 left. Something went wrong'])
  })

  it('says that a scan found nothing new, with nothing to count or take back', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    await renderView(<NothingNew />)
    expect(screen.getByRole('header', { name: 'Nothing new' })).toBeTruthy()
    expect(announce).toHaveBeenLastCalledWith('Nothing new. Rose found no new spends in your messages.')
    expect(screen.queryByTestId('review-count')).toBeNull()
    expect(screen.queryByTestId('review-undo')).toBeNull()
  })

  it('offers to scan when it was opened without a scan, but shows what waits', async () => {
    const onScan = jest.fn()
    await renderView(<NotScanned onScan={onScan} />)
    await press('Scan SMS')
    expect(onScan).toHaveBeenCalledTimes(1)

    await screen.rerender(<Cards scanned={false} />)
    expect(screen.getByTestId('review-card')).toBeTruthy()
  })

  it.each(['cards', 'list'] as const)('leads back to what the last scan added, from the %s', async (mode) => {
    const onOpenAdded = jest.fn()
    await renderView(
      <Added
        mode={mode}
        onOpenAdded={onOpenAdded}
      />
    )
    await press('Rose added 9 by itself, ₹4,210 in total. Check or undo.')
    expect(onOpenAdded).toHaveBeenCalledTimes(1)
  })

  it.each([
    [
      { count: 9, total: 4210, alreadyInRose: 2 },
      'Rose added 9 by itself, ₹4,210 in total · 2 already in Rose. Check or undo.',
    ],
    [
      { count: 0, total: 0, alreadyInRose: 2 },
      '2 already in Rose, Rose put the messages with the expenses. Check or undo.',
    ],
    [
      { count: 0, total: 0, alreadyInRose: 1 },
      '1 already in Rose, Rose put the message with the expense. Check or undo.',
    ],
  ])('leads back to a scan that found payments in Rose already (%j)', async (added, label) => {
    const onOpenAdded = jest.fn()
    await renderView(
      <Added
        added={added}
        onOpenAdded={onOpenAdded}
      />
    )
    await press(label)
    expect(onOpenAdded).toHaveBeenCalledTimes(1)
  })

  it.each([undefined, true])('takes back the last one of the queue (SMS access off: %s)', async (smsOff) => {
    const onUndo = jest.fn()
    await renderView(
      <ClearCanUndo
        smsOff={smsOff}
        onUndo={onUndo}
      />
    )
    await press('Undo')
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it('explains that SMS access is off, and offers to allow it', async () => {
    const onAllowSms = jest.fn()
    await renderView(<SmsOffEmpty onAllowSms={onAllowSms} />)
    expect(screen.getByText('SMS access is off')).toBeTruthy()
    expect(screen.getByText(/^Rose finds your spends by reading your bank messages on this phone\./)).toBeTruthy()
    await press('Allow SMS access')
    expect(onAllowSms).toHaveBeenCalledTimes(1)
  })

  it.each([SmsOff, SmsOffList])('keeps what was read before when SMS access is off', async (Story) => {
    const onAllowSms = jest.fn()
    await renderView(<Story onAllowSms={onAllowSms} />)
    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    await press(/^SMS access is off/)
    expect(onAllowSms).toHaveBeenCalledTimes(1)
  })

  it('says that it reads the messages', async () => {
    await renderView(<Loading />)
    expect(screen.getByLabelText('Reading your messages')).toBeTruthy()
    await screen.rerender(<LoadingList />)
    expect(screen.getByTestId('review-loading')).toBeTruthy()
  })

  it('says when the queue could not be read, and tries again', async () => {
    const onRetry = jest.fn()
    await renderView(<Failed onRetry={onRetry} />)
    expect(screen.getByText('Something went wrong')).toBeTruthy()
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('leaves the waiting spends alone when the new messages could not be read', async () => {
    await renderView(<Cards inboxFailed />)
    expect(screen.getByText('Swiggy Instamart')).toBeTruthy()
    expect(screen.queryByText('Something went wrong')).toBeNull()
  })

  it('says that the new messages could not be read once nothing is left, not that the queue is clear', async () => {
    const onRetry = jest.fn()
    const onUndo = jest.fn()
    await renderView(
      <InboxFailedCanUndo
        onRetry={onRetry}
        onUndo={onUndo}
      />
    )
    expect(screen.queryByText('Queue clear')).toBeNull()
    await press('Try again')
    expect(onRetry).toHaveBeenCalledTimes(1)
    await press('Undo')
    expect(onUndo).toHaveBeenCalledTimes(1)

    // With nothing to take back, as when the queue could not be read.
    await screen.rerender(<NothingNew inboxFailed />)
    expect(screen.getByText('Something went wrong')).toBeTruthy()
    expect(screen.queryByTestId('review-count')).toBeNull()
  })

  it('goes back', async () => {
    const onBack = jest.fn()
    await renderView(<NarrowList onBack={onBack} />)
    expect(within(screen.getByTestId('review-item-1')).getByText('₹99.50')).toBeTruthy()
    await press('Back')
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  describe('a new category', () => {
    it('is made from "+ New" under the card, and chosen for that card', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PETS)
      const onSelectCategory = jest.fn()
      await renderView(
        <Cards
          onCreateCategory={onCreateCategory}
          onSelectCategory={onSelectCategory}
        />
      )

      await press('New category')
      await fireEvent.changeText(screen.getByTestId('review-category-name-input'), 'Pets')
      await fireEvent.press(screen.getByTestId('review-category-name-confirm'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pets')
      expect(onSelectCategory).toHaveBeenCalledWith(expect.objectContaining({ merchant: 'Swiggy Instamart' }), PETS.id)
    })

    it('is made from "+ New" in the list’s sheet, and moves that spend to it', async () => {
      const onCreateCategory = jest.fn().mockResolvedValue(PETS)
      const onSelectCategory = jest.fn()
      await renderView(
        <List
          onCreateCategory={onCreateCategory}
          onSelectCategory={onSelectCategory}
        />
      )

      await press('Category for Apollo Pharmacy, Health')
      await press('New category')
      await fireEvent.changeText(screen.getByTestId('recategorise-name-input'), 'Pets')
      await fireEvent.press(screen.getByTestId('recategorise-create-move'))

      expect(onCreateCategory).toHaveBeenCalledWith('Pets')
      expect(onSelectCategory).toHaveBeenCalledWith(expect.objectContaining({ merchant: 'Apollo Pharmacy' }), PETS.id)
    })

    it('shows the naming state (67) and the made category with its line (68)', async () => {
      await renderView(<NamingCategory />)
      expect(screen.getByText('Groceries already exists.')).toBeTruthy()

      await renderView(<CategoryCreated />)
      expect(screen.getByRole('button', { name: 'Pets', selected: true })).toBeTruthy()
      expect(screen.getByText('Pets added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
    })

    it('past 12 categories, shows "Search" under the card in place of "+ New", and the search when open (71)', async () => {
      await renderView(<ManyCategories />)
      expect(screen.getByTestId('review-category-search')).toBeTruthy()
      expect(screen.queryByTestId('review-category-new')).toBeNull()

      await renderView(<SearchingCategory />)
      expect(screen.getByText('Create “Pet care”')).toBeTruthy()
    })

    it('past 12 categories, shows the search in the list’s sheet', async () => {
      await renderView(<ManyCategories mode='list' />)
      await press('Category for Apollo Pharmacy, Health')
      expect(screen.getByTestId('recategorise-search-input')).toBeTruthy()
    })
  })
})
