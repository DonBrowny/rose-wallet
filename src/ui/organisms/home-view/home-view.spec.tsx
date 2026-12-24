import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { answerMeasure } from '@/test-utils/answer-measure'
import * as stories from './home-view.stories'

const {
  Playground,
  UnderPace,
  OnPace,
  AheadOfPace,
  FreshMonth,
  LastDay,
  OverBudget,
  OverBudgetSmsOff,
  OverBudgetToReview,
  SmsOffToReview,
  ThreeBanners,
  ThreeBannersNarrow,
  ThreeBannersGettingStarted,
  LongAmounts,
  LongAmountsNarrow,
  NoBudget,
  NoBudgetNoExpenses,
  SmsOff,
  ToReview,
  Failed,
  NoExpenses,
  Loading,
  LongContent,
  WithoutName,
  GettingStarted,
  GettingStartedNewUser,
  GettingStartedNoBudgetSmsOff,
  GettingStartedDone,
  TourAdd,
  GettingStartedNarrow,
  TourAddNarrow,
} = composeStories(stories)

describe('HomeView', () => {
  it.each([
    ['04-Home', Playground, ['₹3,581 ahead of pace', '₹1,541', '14 days left', 'within daily']],
    ['under pace', UnderPace, ['₹5,939 under pace', '₹2,221', '14 days left', 'within daily']],
    ['on pace', OnPace, ['On pace for the month', '₹1,793', '14 days left', 'within daily']],
    ['ahead of pace', AheadOfPace, ['₹7,961 ahead of pace', '₹1,229', '14 days left', 'over daily']],
    ['fresh', FreshMonth, ['Fresh month · 30 days to go', '₹2,000', '30 days left', 'nothing yet']],
    // ₹500 is left, but ₹2,000 was safe in the morning.
    ['the last day', LastDay, ['On pace for the month', '₹500', '1 day left', 'within daily']],
    ['over budget', OverBudget, ['₹4,300 over budget', '₹0', 'budget used up', 'over budget']],
  ])('shows the figures of a month: %s', async (_, Story, texts) => {
    await render(<Story />)
    for (const text of texts) expect(screen.getAllByText(text).length).toBeGreaterThan(0)
  })

  it("shows each category's share of the month's spending", async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Food & dining, ₹4,400, 11% of this month')).toBeTruthy()
  })

  it('describes each expense by its source and day', async () => {
    await render(<Playground />)
    expect(screen.getByLabelText('Uber, ₹265, Read from SMS, Today · 8:40 AM')).toBeTruthy()
    expect(screen.getByLabelText('BigBasket, ₹2,140, Read from statement, Yesterday')).toBeTruthy()
    expect(screen.getByLabelText('Chai with Anjali, ₹120, Typed in, Yesterday')).toBeTruthy()
    expect(screen.getByLabelText('Airtel broadband, ₹1,199, Read from SMS, Sat, 15 Aug')).toBeTruthy()
  })

  it('leaves the time out for a statement expense of today, and shows paise', async () => {
    const [first] = Playground.args.recent!
    await render(<Playground recent={[{ ...first, amount: 99.5, source: 'statement' }]} />)
    expect(screen.getByLabelText('Blue Tokai Coffee, ₹99.50, Read from statement, Today')).toBeTruthy()
  })

  it('calls the handler of everything that can be pressed', async () => {
    const handlers = {
      onHistory: jest.fn(),
      onSettings: jest.fn(),
      onEditBudget: jest.fn(),
      onAllCategories: jest.fn(),
      onSeeAll: jest.fn(),
      onOpenExpense: jest.fn(),
      onAdd: jest.fn(),
    }
    await render(<Playground {...handlers} />)

    await fireEvent.press(screen.getByLabelText('History'))
    await fireEvent.press(screen.getByLabelText('Settings'))
    await fireEvent.press(screen.getByText('of ₹60,000 budget'))
    await fireEvent.press(screen.getByText('All'))
    await fireEvent.press(screen.getByText('See all 34'))
    await fireEvent.press(screen.getByLabelText(/^Uber/))
    await fireEvent.press(screen.getByLabelText('Add an expense'))

    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1)
    expect(handlers.onOpenExpense).toHaveBeenCalledWith(2)
  })

  it('shows the ways to add an expense in place of the lists when there are none', async () => {
    const handlers = { onScanMessages: jest.fn(), onTypeExpense: jest.fn(), onImportStatement: jest.fn() }
    await render(<NoExpenses {...handlers} />)
    expect(screen.getByText('Fresh month · 30 days to go')).toBeTruthy()
    expect(screen.queryByText('Top categories')).toBeNull()
    expect(screen.queryByText('Recent')).toBeNull()

    await fireEvent.press(screen.getByText('Scan your bank SMS'))
    await fireEvent.press(screen.getByText('Type one in'))
    await fireEvent.press(screen.getByText('Import a statement'))
    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1)
  })

  it("keeps last month's expenses on a fresh month", async () => {
    await render(<FreshMonth />)
    expect(screen.getByText('Recent')).toBeTruthy()
    expect(screen.queryByTestId('home-ways-in')).toBeNull()
  })

  it('titles a typed expense with no name by its category, and an SMS one Unknown', async () => {
    await render(<WithoutName />)

    expect(screen.getByLabelText('Food & dining, ₹50, Typed in, Today · 9:12 AM')).toBeTruthy()
    expect(screen.getByLabelText('Unknown, ₹265, Read from SMS, Today · 8:40 AM')).toBeTruthy()
  })

  it.each([undefined, null, 0])('asks for a budget in place of the meter when it is %s', async (budget) => {
    const onEditBudget = jest.fn()
    await render(
      <NoBudget
        budget={budget}
        onEditBudget={onEditBudget}
      />
    )
    expect(screen.queryByTestId('home-gauge')).toBeNull()
    expect(screen.queryByText('Safe to spend / day')).toBeNull()
    expect(screen.getByText('34 expenses · 14 days left')).toBeTruthy()
    expect(screen.getByText('Recent')).toBeTruthy()

    await fireEvent.press(screen.getByText('Set a budget'))
    expect(onEditBudget).toHaveBeenCalledTimes(1)
  })

  it('shows a new user both cards', async () => {
    await render(<NoBudgetNoExpenses />)
    expect(screen.getByText('0 expenses · 14 days left')).toBeTruthy()
    expect(screen.getByText('Set a monthly budget')).toBeTruthy()
    expect(screen.getByText('No expenses yet')).toBeTruthy()
  })

  it('offers to adjust a budget that is used up', async () => {
    const onEditBudget = jest.fn()
    await render(<OverBudget onEditBudget={onEditBudget} />)
    await fireEvent.press(
      screen.getByRole('button', { name: 'August’s budget is used up, ₹4,300 over, with 14 days left, Adjust' })
    )
    expect(onEditBudget).toHaveBeenCalledTimes(1)
  })

  it('shows no over-budget banner when exactly the budget is spent', async () => {
    await render(<OverBudget budget={64300} />)
    expect(screen.queryByTestId('home-over-banner')).toBeNull()
  })

  it('says when SMS access is off, and keeps the categories', async () => {
    const onAllowSms = jest.fn()
    const onDismissSms = jest.fn()
    await render(
      <SmsOff
        onAllowSms={onAllowSms}
        onDismissSms={onDismissSms}
      />
    )
    expect(screen.getByText('Top categories')).toBeTruthy()
    await fireEvent.press(screen.getByText('Allow SMS access'))
    expect(onAllowSms).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByText('Not now'))
    expect(onDismissSms).toHaveBeenCalledTimes(1)
  })

  it('leads to the messages that wait for review', async () => {
    const onScanMessages = jest.fn()
    await render(<ToReview onScanMessages={onScanMessages} />)
    await fireEvent.press(
      screen.getByRole('button', { name: '3 messages read on-device, Review before they join your ledger' })
    )
    expect(onScanMessages).toHaveBeenCalledTimes(1)

    await screen.rerender(<ToReview toReview={1} />)
    expect(screen.getByText('1 message read on-device')).toBeTruthy()
    expect(screen.getByText('Review before it joins your ledger')).toBeTruthy()

    await screen.rerender(<ToReview toReview={0} />)
    expect(screen.queryByTestId('home-review-banner')).toBeNull()
  })

  describe('more than one banner', () => {
    const front = () =>
      screen
        .getAllByTestId(/^home-(sms|review|over)-banner$/, { includeHiddenElements: true })
        .map((n) => n.props.testID)
    const edges = () => screen.queryAllByTestId(/^home-banners-behind-\d$/, { includeHiddenElements: true }).length

    it.each([
      ['all three', ThreeBanners, 'home-sms-banner', 2],
      ['SMS access and messages', SmsOffToReview, 'home-sms-banner', 1],
      ['SMS access and the budget', OverBudgetSmsOff, 'home-sms-banner', 1],
      ['messages and the budget', OverBudgetToReview, 'home-review-banner', 1],
      ['SMS access alone', SmsOff, 'home-sms-banner', 0],
      ['messages alone', ToReview, 'home-review-banner', 0],
      ['the budget alone', OverBudget, 'home-over-banner', 0],
    ])('draws the first in full and the edges of the others: %s', async (_, Story, first, others) => {
      await render(<Story />)

      expect(front()).toEqual([first])
      expect(edges()).toBe(others)
    })

    it('moves the next one up when the front one goes', async () => {
      const { rerender } = await render(<ThreeBanners />)

      await rerender(<ThreeBanners smsOff={false} />)
      expect([front(), edges()]).toEqual([['home-review-banner'], 1])

      await rerender(
        <ThreeBanners
          smsOff={false}
          toReview={0}
        />
      )
      expect([front(), edges()]).toEqual([['home-over-banner'], 0])

      await rerender(<ThreeBanners toReview={0} />)
      expect([front(), edges()]).toEqual([['home-sms-banner'], 1])
    })

    it('has TalkBack say how many more there are', async () => {
      const { rerender } = await render(<ThreeBanners />)
      const names = () => talkBackStops(screen.container).map(({ name }) => name)
      expect(names().filter((name) => /more notice/.test(name))).toEqual([
        expect.stringMatching(/^Rose isn’t reading your bank SMS, Expenses .* 2 more notices$/),
      ])
      expect(names().some((name) => /budget is used up,|messages read/.test(name))).toBe(false)

      await rerender(<ThreeBanners smsOff={false} />)
      expect(names()).toContain('3 messages read on-device, Review before they join your ledger, 1 more notice')
    })

    it('keeps the buttons of the front one', async () => {
      const onDismissSms = jest.fn()
      const onEditBudget = jest.fn()
      await render(
        <ThreeBanners
          onDismissSms={onDismissSms}
          onEditBudget={onEditBudget}
        />
      )
      await fireEvent.press(screen.getByText('Not now'))

      expect(onDismissSms).toHaveBeenCalledTimes(1)
      expect(onEditBudget).not.toHaveBeenCalled()
    })

    it('leaves the other parts where they are', async () => {
      await render(<ThreeBannersGettingStarted />)
      const order = screen
        .getAllByTestId(/^(home-gauge|home-banners|getting-started|home-categories|home-recent)$/)
        .map(({ props }) => props.testID)

      expect(order).toEqual(['home-gauge', 'home-banners', 'getting-started', 'home-categories', 'home-recent'])
    })

    it('renders at 360 dp wide', async () => {
      await render(<ThreeBannersNarrow />)

      expect(edges()).toBe(2)
    })
  })

  it('has TalkBack read long amounts in full', async () => {
    await render(<LongAmounts />)
    expect(screen.getByLabelText(/^Spent ₹1,11,43,948 of ₹60,000 budget\. ₹1,10,83,948 over budget\.$/)).toBeTruthy()
    expect(screen.getByLabelText('Food & dining, ₹1,11,13,192, 100% of this month')).toBeTruthy()

    await render(<LongAmountsNarrow />)
    expect(screen.getByText('₹1,10,83,948 over, with 14 days left')).toBeTruthy()
  })

  it('lifts the add button above a toast', async () => {
    await render(<UnderPace fabLift={64} />)

    expect(screen.getByTestId('home-add')).toHaveStyle({ bottom: 24 + 64 })
  })

  it('shows the header and a skeleton while loading, and no add button', async () => {
    await render(<Loading />)
    expect(screen.getByText('August 2026')).toBeTruthy()
    expect(screen.getByLabelText('Loading your month')).toBeTruthy()
    expect(screen.queryByTestId('home-add')).toBeNull()
  })

  it('reads an error out, and tries again', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const onRetry = jest.fn()
    await render(<Failed onRetry={onRetry} />)

    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Something went wrong\. Rose couldn’t load/))
    expect(screen.queryByTestId('home-add')).toBeNull()
    await fireEvent.press(screen.getByText('Try again'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders long names and an expense with no category', async () => {
    await render(<LongContent />)
    expect(screen.getByLabelText('Uber, ₹99.50, Typed in, Today · 12:05 AM')).toBeTruthy()
  })

  describe('getting started', () => {
    /** The test IDs of the blocks of Home, from the top. */
    const order = () =>
      screen
        .getAllByTestId(/^(home-gauge|home-budget-prompt|home-sms-banner|getting-started|home-ways-in|home-recent)$/)
        .map(({ props }) => props.testID)

    it('has the card under the strip and over the lists', async () => {
      await render(<GettingStarted />)

      expect(order()).toEqual(['home-gauge', 'getting-started', 'home-recent'])
      expect(screen.getByText('1 of 2 done')).toBeTruthy()
    })

    it('has it over the ways to add an expense for a new user', async () => {
      await render(<GettingStartedNewUser />)

      expect(order()).toEqual(['home-gauge', 'getting-started', 'home-ways-in'])
    })

    it('has it under a banner, and with no budget too', async () => {
      await render(<GettingStartedNoBudgetSmsOff />)

      expect(order()).toEqual(['home-budget-prompt', 'home-sms-banner', 'getting-started', 'home-ways-in'])
    })

    it('says All done once both tasks are', async () => {
      await render(<GettingStartedDone />)

      expect(screen.getByText('All done!')).toBeTruthy()
      expect(screen.getByTestId('getting-started-close')).toBeTruthy()
    })

    it('is not there without its progress', async () => {
      await render(<Playground />)

      expect(screen.queryByTestId('getting-started')).toBeNull()
    })

    it('renders at 360 dp wide', async () => {
      await render(<GettingStartedNarrow />)

      expect(screen.getByTestId('getting-started')).toBeTruthy()
    })
  })

  describe('the tip at the add button', () => {
    let stopMeasuring: () => void

    beforeEach(() => {
      stopMeasuring = answerMeasure({
        'home-tour': { x: 0, y: 0, width: 412, height: 915 },
        'home-add': { x: 332, y: 807, width: 60, height: 60 },
      })
    })

    afterEach(() => stopMeasuring())

    it('ends with Got it, and with Skip', async () => {
      const onEnd = jest.fn()
      const onAdd = jest.fn()
      await render(
        <TourAdd
          tour={{ onEnd }}
          onAdd={onAdd}
        />
      )
      expect(screen.getByText('2/2')).toBeTruthy()

      await fireEvent.press(screen.getByRole('button', { name: 'Got it' }))
      await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))

      expect(onEnd).toHaveBeenCalledTimes(2)
      expect(onAdd).not.toHaveBeenCalled()
    })

    it('ends and opens the add sheet on a tap on the button it points at', async () => {
      const onEnd = jest.fn()
      const onAdd = jest.fn()
      await render(
        <TourAdd
          tour={{ onEnd }}
          onAdd={onAdd}
        />
      )

      // The button behind the tip is hidden from TalkBack: only the tip's own is found.
      await fireEvent.press(screen.getByRole('button', { name: 'Add an expense' }))

      expect(onEnd).toHaveBeenCalledTimes(1)
      expect(onAdd).toHaveBeenCalledTimes(1)
    })

    it('leaves only the tip to TalkBack', async () => {
      await render(<TourAdd />)

      expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull()
      expect(screen.getByLabelText(/^Tip 2 of 2: Add an expense/)).toBeTruthy()
    })

    it('waits while Home loads, and does not show over an error', async () => {
      const { rerender } = await render(<TourAdd summary={undefined} />)
      expect(screen.queryByTestId('home-tour')).toBeNull()

      await rerender(<TourAdd failed />)
      expect(screen.queryByTestId('home-tour')).toBeNull()
    })

    it('renders at 360 dp wide', async () => {
      await render(<TourAddNarrow />)

      expect(screen.getByTestId('home-tour-tip')).toBeTruthy()
    })
  })
})
