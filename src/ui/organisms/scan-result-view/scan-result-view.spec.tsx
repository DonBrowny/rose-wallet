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
