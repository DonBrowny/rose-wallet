import type { ReviewTxn } from '@/types/sms-parsing'
import { isDraft } from 'immer'
import { reviewNext, reviewPrev, reviewReset, reviewUpdateItem, useAppStore } from './use-store'

// jest-setup.js replaces zustand's immer middleware with a deep-clone stand-in for every spec, so no other spec
// runs immer. This one runs the real middleware, and with it the real immer, against the real store.
jest.unmock('zustand/middleware/immer')

jest.mock('@/services/sms-parsing/pattern-approval-service', () => ({
  PatternApprovalService: { approve: jest.fn() },
}))

type AppState = ReturnType<typeof useAppStore.getState>

const initialState = useAppStore.getState()

function makeTxns(): ReviewTxn[] {
  return [
    { smsId: 1, amount: 100, type: 'debit', merchantRaw: 'A', bank: 'B', date: 1, sender: 'a', body: 'x' },
    { smsId: 2, amount: 200, type: 'debit', merchantRaw: 'C', bank: 'D', date: 2, sender: 'b', body: 'y' },
  ]
}

function dataOf(state: AppState) {
  const { patternReview, editExpenseModal, isSaving, error } = state
  return { patternReview, editExpenseModal, isSaving, error }
}

/** Runs an action, checks that it made a new state and left the previous one as it was, and returns both. */
function runAction(action: () => void): { before: AppState; after: AppState } {
  const before = useAppStore.getState()
  const copyOfBefore = structuredClone(dataOf(before))
  action()
  const after = useAppStore.getState()
  expect(after).not.toBe(before)
  expect(dataOf(before)).toEqual(copyOfBefore)
  return { before, after }
}

describe('useAppStore with the real immer middleware', () => {
  beforeEach(() => {
    useAppStore.setState(initialState, true)
  })

  it('hands setState an immer draft', () => {
    let receivedDraft = false
    useAppStore.setState((state) => {
      receivedDraft = isDraft(state)
    })
    expect(receivedDraft).toBe(true)
  })

  it('setPatternReview makes a new state and keeps the modal branch', () => {
    const txns = makeTxns()
    const { before, after } = runAction(() => useAppStore.getState().setPatternReview(txns, 'NAME'))
    expect(after.patternReview).not.toBe(before.patternReview)
    expect(after.patternReview).toEqual({ transactions: txns, name: 'NAME', currentIndex: 0 })
    expect(after.editExpenseModal).toBe(before.editExpenseModal)
  })

  it('openEditExpenseModal makes a new state and keeps the review branch', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    const { before, after } = runAction(() => useAppStore.getState().openEditExpenseModal(7))
    expect(after.editExpenseModal).not.toBe(before.editExpenseModal)
    expect(after.editExpenseModal).toEqual({ isOpen: true, expenseId: 7 })
    expect(after.patternReview).toBe(before.patternReview)
  })

  it('closeEditExpenseModal makes a new state and keeps the review branch', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    useAppStore.getState().openEditExpenseModal(7)
    const { before, after } = runAction(() => useAppStore.getState().closeEditExpenseModal())
    expect(after.editExpenseModal).not.toBe(before.editExpenseModal)
    expect(after.editExpenseModal).toEqual({ isOpen: false, expenseId: null })
    expect(after.patternReview).toBe(before.patternReview)
  })

  it('reviewNext makes a new review branch and keeps its transactions and the modal branch', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    const { before, after } = runAction(reviewNext)
    expect(after.patternReview).not.toBe(before.patternReview)
    expect(after.patternReview.currentIndex).toBe(1)
    expect(after.patternReview.transactions).toBe(before.patternReview.transactions)
    expect(after.editExpenseModal).toBe(before.editExpenseModal)
  })

  it('reviewPrev makes a new review branch and keeps its transactions and the modal branch', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    reviewNext()
    reviewNext()
    const { before, after } = runAction(reviewPrev)
    expect(after.patternReview).not.toBe(before.patternReview)
    expect(after.patternReview.currentIndex).toBe(1)
    expect(after.patternReview.transactions).toBe(before.patternReview.transactions)
    expect(after.editExpenseModal).toBe(before.editExpenseModal)
  })

  it('reviewReset makes a new review branch and keeps its transactions and the modal branch', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    reviewNext()
    const { before, after } = runAction(reviewReset)
    expect(after.patternReview).not.toBe(before.patternReview)
    expect(after.patternReview.currentIndex).toBe(0)
    expect(after.patternReview.transactions).toBe(before.patternReview.transactions)
    expect(after.editExpenseModal).toBe(before.editExpenseModal)
  })

  it('reviewUpdateItem replaces only the patched transaction', () => {
    useAppStore.getState().setPatternReview(makeTxns(), 'N')
    const { before, after } = runAction(() => reviewUpdateItem(1, { merchantRaw: 'ZZ' }))
    const [firstBefore, secondBefore] = before.patternReview.transactions
    const [firstAfter, secondAfter] = after.patternReview.transactions
    expect(after.patternReview.transactions).not.toBe(before.patternReview.transactions)
    expect(firstAfter).toBe(firstBefore)
    expect(secondAfter).not.toBe(secondBefore)
    expect(secondAfter).toEqual({ ...secondBefore, merchantRaw: 'ZZ' })
    expect(after.editExpenseModal).toBe(before.editExpenseModal)
  })
})
