import { ADDED } from '@/gallery/sample-scan'
import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import * as stories from './scan-result-view.stories'

const {
  Playground,
  AddedAndWaiting,
  AddedAndAlreadyInRose,
  OnlyAlreadyInRose,
  OneAlreadyInRose,
  One,
  NothingWaits,
  Narrow,
  OffersReminders,
  OffersRemindersNarrow,
  FormatToTeach,
  FormatsToTeachAndReminders,
} = composeStories(stories)

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const title = () => screen.getByTestId('scan-result-title')

let announce: jest.SpyInstance
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

it('says how many were added, what they add up to, and how many need the user', async () => {
  const onReview = jest.fn()
  await render(<AddedAndWaiting onReview={onReview} />)

  expect(screen.getByRole('header', { name: 'Added 9 · 3 need you' })).toBeTruthy()
  expect(screen.getByText('₹4,210 in total')).toBeTruthy()
  await press('Review 3')
  expect(onReview).toHaveBeenCalledTimes(1)
})

it('has TalkBack read the result when it opens, and again when one is moved to review', async () => {
  await render(<Playground />)
  expect(announce).toHaveBeenLastCalledWith('Added 9, ₹4,210 in total. 3 need you')

  await press('Move Uber, ₹312.50, to review')
  expect(title()).toHaveTextContent('Added 8 · 4 need you')
  expect(announce).toHaveBeenLastCalledWith('Added 8, ₹3,897.50 in total. 4 need you')
})

it('asks before it takes several back', async () => {
  const onUndo = jest.fn()
  await render(<AddedAndWaiting onUndo={onUndo} />)
  await press('Undo all')
  expect(screen.getByText('Undo all 9?')).toBeTruthy()
  await press('Cancel')
  expect(onUndo).not.toHaveBeenCalled()

  await press('Undo all')
  await fireEvent.press(screen.getByTestId('scan-result-undo-dialog-confirm'))
  expect(onUndo).toHaveBeenCalledTimes(1)
})

describe('expenses with receipts', () => {
  const REVIEW = 'It comes off your totals and waits for you in the review. Rose won’t add it by itself again.'
  const question = (id: string) => screen.queryByTestId(`scan-result-${id}-dialog-text`)
  const [first, second] = ADDED

  it('are asked about before one is moved to review, and the others are not', async () => {
    const onMoveToReview = jest.fn()
    await render(
      <AddedAndWaiting
        receiptCounts={new Map([[first.id, 2]])}
        onMoveToReview={onMoveToReview}
      />
    )
    const move = (index: number) => fireEvent.press(screen.getByTestId(`scan-added-${index}-action`))
    await move(1)
    expect(onMoveToReview.mock.calls).toEqual([[second.id]])

    await move(0)
    expect(screen.getByText(`${REVIEW} The 2 receipts kept with it are deleted too.`)).toBeTruthy()
    await press('Cancel')
    expect(question('move')).toBeNull()
    expect(onMoveToReview).toHaveBeenCalledTimes(1)

    await move(0)
    await fireEvent.press(screen.getByTestId('scan-result-move-dialog-confirm'))
    expect(onMoveToReview).toHaveBeenLastCalledWith(first.id)
    expect(question('move')).toBeNull()
  })

  it('are asked about before the only one is undone', async () => {
    const onUndo = jest.fn()
    await render(
      <One
        receiptCounts={new Map([[first.id, 1]])}
        onUndo={onUndo}
      />
    )
    await press('Undo')
    expect(onUndo).not.toHaveBeenCalled()
    expect(screen.getByText('Undo this expense?')).toBeTruthy()
    expect(screen.getByText(`${REVIEW} The receipt kept with it is deleted too.`)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('scan-result-undo-dialog-confirm'))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it('are in the question before all is undone, and are not those that were in Rose already', async () => {
    const counts = new Map([
      [first.id, 2],
      [second.id, 1],
    ])
    const { rerender } = await render(<AddedAndWaiting receiptCounts={counts} />)
    await press('Undo all')
    expect(
      screen.getByText(/ Rose won’t add them by itself again\. The 3 receipts kept with them are deleted too\.$/)
    ).toBeTruthy()

    await rerender(<AddedAndAlreadyInRose receiptCounts={counts} />)
    await press('Undo all')
    expect(screen.getByText(/ The 3 receipts kept with what Rose added are deleted too\.$/)).toBeTruthy()
  })

  it('leave the question as it is when there are none', async () => {
    await render(<AddedAndWaiting receiptCounts={new Map()} />)
    await press('Undo all')
    expect(
      screen.getByText('They come off your totals and wait for you in the review. Rose won’t add them by itself again.')
    ).toBeTruthy()
  })
})

it('takes one back at once', async () => {
  const onUndo = jest.fn()
  await render(<One onUndo={onUndo} />)
  expect(title()).toHaveTextContent('Added 1 · 1 needs you')
  await press('Undo')
  expect(onUndo).toHaveBeenCalledTimes(1)
})

it('says how many payments were in Rose already, and that Undo takes those back too', async () => {
  const onUndo = jest.fn()
  await render(<AddedAndAlreadyInRose onUndo={onUndo} />)
  expect(title()).toHaveTextContent('Added 9 · 3 need you')
  expect(screen.getByText('₹4,210 in total · 2 already in Rose')).toBeTruthy()
  expect(announce).toHaveBeenLastCalledWith('Added 9, ₹4,210 in total. 2 already in Rose. 3 need you')

  await press('Undo all')
  expect(screen.getByText('Undo all 11?')).toBeTruthy()
  expect(screen.getByText(/^What Rose added comes off your totals, and the expenses you had stay\./)).toBeTruthy()
  await fireEvent.press(screen.getByTestId('scan-result-undo-dialog-confirm'))
  expect(onUndo).toHaveBeenCalledTimes(1)
})

it('says so first when that is all the scan did', async () => {
  await render(<OnlyAlreadyInRose />)
  expect(title()).toHaveTextContent('2 already in Rose · 3 need you')
  expect(screen.getByText('Rose put the messages with the expenses. Each still counts once.')).toBeTruthy()
  expect(announce).toHaveBeenLastCalledWith('2 already in Rose. 3 need you')
  expect(screen.queryByTestId('scan-added-0-open')).toBeNull()

  await press('Undo all')
  expect(screen.getByText('Undo all 2?')).toBeTruthy()
  expect(screen.getByText(/^The expenses stay\./)).toBeTruthy()
})

it('takes one link back at once, and is done when nothing waits', async () => {
  const onUndo = jest.fn()
  await render(<OneAlreadyInRose onUndo={onUndo} />)
  expect(title()).toHaveTextContent(/^1 already in Rose$/)
  expect(screen.getByText('Rose put the message with the expense. It still counts once.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
  await press('Undo')
  expect(onUndo).toHaveBeenCalledTimes(1)
})

it('asks before Undo when one was added and one linked', async () => {
  const onUndo = jest.fn()
  await render(
    <One
      alreadyInRose={1}
      onUndo={onUndo}
    />
  )
  await press('Undo all')
  expect(onUndo).not.toHaveBeenCalled()
  expect(screen.getByText('Undo all 2?')).toBeTruthy()
})

it('is done when nothing waits', async () => {
  const onDone = jest.fn()
  await render(<NothingWaits onDone={onDone} />)
  expect(title()).toHaveTextContent('Added 4')
  await press('Done')
  expect(onDone).toHaveBeenCalledTimes(1)
})

it('opens an expense, and goes back', async () => {
  const onOpenExpense = jest.fn()
  const onBack = jest.fn()
  await render(
    <Narrow
      onOpenExpense={onOpenExpense}
      onBack={onBack}
    />
  )
  expect(title()).toHaveTextContent('Added 200 · 1,240 need you')
  await fireEvent.press(screen.getByTestId('scan-added-0-open'))
  expect(onOpenExpense).toHaveBeenCalledWith(10)
  await press('Back')
  expect(onBack).toHaveBeenCalledTimes(1)
})

describe('the line that says reminders exist', () => {
  const LINE = 'Your scan before this one was 12 days ago. Rose can remind you sooner.'

  it('is not there when the prop is left out', async () => {
    await render(<AddedAndWaiting />)

    expect(screen.queryByTestId('scan-result-reminders')).toBeNull()
    expect(screen.queryByText(/Rose can remind you/)).toBeNull()
  })

  it('says when the scan before was, and its link calls onTurnOn', async () => {
    const onTurnOn = jest.fn()
    await render(<OffersReminders remindersOffer={{ ago: '12 days ago', onTurnOn }} />)

    await fireEvent.press(screen.getByRole('link', { name: `${LINE} Turn on reminders` }))
    expect(onTurnOn).toHaveBeenCalledTimes(1)
  })

  it('lies between the total and the list, for TalkBack too', async () => {
    await render(<OffersReminders />)
    const names = talkBackStops(screen.container).map(({ name }) => name)
    const link = names.indexOf(`${LINE} Turn on reminders`)

    expect(names[link - 1]).toBe('Undo all')
    expect(names.indexOf('₹4,210 in total')).toBeLessThan(link)
    expect(names.indexOf('Review 3')).toBeGreaterThan(link)
  })

  it('renders the longest count 360 dp wide', async () => {
    await render(<OffersRemindersNarrow />)

    expect(screen.getByText(/^Your scan before this one was over a year ago\./)).toBeTruthy()
  })
})

describe('the banner to Message formats (#283)', () => {
  it('is under the total when a format in use can’t read its newest messages, and leads there', async () => {
    const onOpen = jest.fn()
    await render(<FormatToTeach formats={{ toReview: 0, toTeach: 1, onOpen }} />)
    const names = talkBackStops(screen.container).map(({ name }) => name)
    const banner = names.indexOf('1 message format to teach again, Rose can’t read its newest messages')

    expect(names[banner - 1]).toBe('Undo all')
    expect(names.indexOf('Review 3')).toBeGreaterThan(banner)
    await fireEvent.press(screen.getByRole('button', { name: /^1 message format to teach again/ }))
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('counts the formats to review with them, above the line about reminders', async () => {
    await render(<FormatsToTeachAndReminders />)
    const names = talkBackStops(screen.container).map(({ name }) => name)

    expect(names.indexOf('4 message formats to review, 2 can’t read their newest messages')).toBeLessThan(
      names.indexOf('Your scan before this one was 12 days ago. Rose can remind you sooner. Turn on reminders')
    )
  })

  it('is not there for formats to review alone: the end of the review leads to those', async () => {
    await render(<AddedAndWaiting formats={{ toReview: 3, toTeach: 0, onOpen: () => {} }} />)

    expect(screen.queryByTestId('scan-result-formats')).toBeNull()
  })
})
