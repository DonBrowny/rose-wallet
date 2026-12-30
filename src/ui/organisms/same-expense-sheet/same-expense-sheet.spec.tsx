import { SAME_AS_TYPED } from '@/gallery/sample-same-expense'
import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { composeStories } from '@storybook/react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler, Keyboard } from 'react-native'
import { SameExpenseSheet } from './same-expense-sheet'
import * as stories from './same-expense-sheet.stories'

const { Playground, Typed, FromSms, NoMerchant, Deleted, WithReceipts, DeletedWithReceipts, Long } =
  composeStories(stories)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const line = () => screen.queryByTestId('same-expense-line')?.children.join('')

it('shows both, and what Same expense keeps', async () => {
  await render(<Typed />)
  expect(screen.getByRole('header', { name: 'Already recorded?' })).toBeTruthy()
  expect(screen.getByLabelText('This SMS: SUNRISE DAIRY, ₹200, 3 Mar, 5:42 PM')).toBeTruthy()
  // A typed expense has no time of its own.
  expect(screen.getByLabelText('In Rose: Chai with Ravi, ₹200, 3 Mar, Typed in')).toBeTruthy()
  expect(line()).toBe('Same expense keeps “Chai with Ravi” under Food & dining.')
})

it('has the time of both when both come from an SMS, and names the category picked on the card', async () => {
  await render(<FromSms />)
  expect(screen.getByLabelText('This SMS: SUNRISE DAIRY, ₹200, 3 Mar, 5:42 PM')).toBeTruthy()
  expect(screen.getByLabelText('In Rose: SUNRISE DAIRY, ₹200, 3 Mar, 9:05 AM, Read from SMS')).toBeTruthy()
  expect(line()).toBe('Same expense keeps “SUNRISE DAIRY” and files it under Bills.')
})

it('says when there is no merchant', async () => {
  await render(<NoMerchant />)
  expect(screen.getByLabelText(/^This SMS: No merchant, ₹99.50, /)).toBeTruthy()
  expect(screen.getByLabelText(/^In Rose: No merchant, ₹99.50, /)).toBeTruthy()
  expect(line()).toBe('Same expense files it under Other.')
})

it('shows names and amounts in full when they are long', async () => {
  await render(<Long />)
  expect(screen.getAllByText('₹1,23,45,678.90', { includeHiddenElements: true })).toHaveLength(2)
  expect(line()).toMatch(/^Same expense keeps “The Cooperative .* station” and files it under Weekend trips .*\.$/)
})

it.each([
  ['Same expense', 'same'],
  ['Add as new', 'new'],
])('answers with %s', async (button, choice) => {
  const onAnswer = jest.fn()
  await render(<Typed onAnswer={onAnswer} />)
  await press(button)
  expect(onAnswer.mock.calls).toEqual([[choice]])
})

it('asks about a deleted expense in its own words, and adding is the main answer', async () => {
  const onAnswer = jest.fn()
  await render(<Deleted onAnswer={onAnswer} />)
  expect(screen.getByLabelText('Deleted in Rose: Chai with Ravi, ₹200, 3 Mar, Typed in')).toBeTruthy()
  expect(line()).toBeUndefined()
  expect(screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel ?? props.testID)).toEqual([
    'same-expense-same',
    'same-expense-new',
  ])
  await press('Leave it deleted')
  await press('Add as new')
  expect(onAnswer.mock.calls).toEqual([['same'], ['new']])
})

it('says what becomes of the receipts of a typed expense, and nothing of any for an SMS', async () => {
  const note = () => screen.queryByTestId('same-expense-note')?.children.join('')
  await render(<WithReceipts />)
  expect(screen.getByLabelText('You typed: Mixer grinder, ₹5,539, 12 Dec, 6:42 PM')).toBeTruthy()
  expect(line()).toBe('Same expense keeps “Kaveri Electronics” under Shopping.')
  expect(note()).toBe('It has 4 receipts already, so only the first of your 2 will be kept.')

  await screen.rerender(<DeletedWithReceipts />)
  expect(line()).toBeUndefined()
  expect(note()).toBe('If you leave it deleted, your 2 receipts aren’t kept.')

  await screen.rerender(<Typed />)
  expect(note()).toBeUndefined()
})

describe('closing it', () => {
  it('answers nothing, on a tap outside and on Android’s Back', async () => {
    const handlers: (() => unknown)[] = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
      handlers.push(listener as () => unknown)
      return { remove: jest.fn() }
    })
    const onAnswer = jest.fn()
    const onClose = jest.fn()
    await render(
      <Typed
        onAnswer={onAnswer}
        onClose={onClose}
      />
    )
    await fireEvent.press(screen.getByTestId('same-expense-sheet-scrim', { includeHiddenElements: true }))
    expect(onClose).toHaveBeenCalledTimes(1)
    await act(async () => expect(handlers.at(-1)?.()).toBe(true))
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('keeps what it asked in the sheet while it slides away, and puts the keyboard away when it opens', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss')
    const props = { onAnswer: jest.fn(), onClose: jest.fn() }
    await render(
      <SameExpenseSheet
        question={null}
        {...props}
      />
    )
    expect(dismiss).not.toHaveBeenCalled()
    await screen.rerender(
      <SameExpenseSheet
        question={SAME_AS_TYPED}
        {...props}
      />
    )
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Chai with Ravi', { includeHiddenElements: true })).toBeTruthy()
  })
})

it('works in the gallery', async () => {
  await render(<Playground />)
  await press('Add')
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, TAP_PAUSE)))
  await press('Same expense')
  expect(screen.getByText('same')).toBeTruthy()
})
