import type { ReviewPair } from '@/services/statement-import/review-pairs'
import { fireEvent, render, within } from '@testing-library/react-native'
import React from 'react'
import { DuplicateReviewList } from './duplicate-review-list'

const PAIRS: ReviewPair[] = [
  {
    position: 3,
    existingId: 11,
    statement: {
      occurredAt: new Date(2026, 2, 20, 12),
      amount: 2000,
      type: 'debit',
      merchant: 'City Books',
      source: 'statement',
      narration: 'POS 1234XXXXXX5678 CITY BOOKS',
    },
    existing: {
      occurredAt: new Date(2026, 2, 20, 9),
      amount: 2000,
      type: 'debit',
      merchant: 'Other Shop',
      source: 'sms',
    },
  },
  {
    position: 5,
    existingId: 12,
    statement: {
      occurredAt: new Date(2026, 2, 21, 12),
      amount: 350,
      type: 'debit',
      merchant: null,
      source: 'statement',
      narration: 'ATM',
    },
    existing: { occurredAt: null, amount: 350, type: 'debit', merchant: null, source: 'manual' },
  },
]

describe('DuplicateReviewList', () => {
  it('shows both sides of each pair', async () => {
    const { getByTestId } = await render(
      <DuplicateReviewList
        pairs={PAIRS}
        separate={[]}
        onChange={jest.fn()}
        onConfirm={jest.fn()}
      />
    )

    const first = within(getByTestId('review-pair-3'))
    expect(first.getByText('City Books')).toBeTruthy()
    expect(first.getByText('Other Shop')).toBeTruthy()
    expect(first.getByText('SMS')).toBeTruthy()
    expect(first.getAllByText('20 Mar 2026')).toHaveLength(2)

    const second = within(getByTestId('review-pair-5'))
    expect(second.getAllByText('No merchant')).toHaveLength(2)
    expect(second.getByText('Added by you')).toBeTruthy()
    expect(second.getByText('No date')).toBeTruthy()
  })

  it('marks a pair as different or the same', async () => {
    const onChange = jest.fn()
    const { getByTestId } = await render(
      <DuplicateReviewList
        pairs={PAIRS}
        separate={[5]}
        onChange={onChange}
        onConfirm={jest.fn()}
      />
    )

    await fireEvent.press(within(getByTestId('review-pair-3')).getByText('Different'))
    expect(onChange).toHaveBeenCalledWith(3, true)
    await fireEvent.press(within(getByTestId('review-pair-5')).getByText('Same transaction'))
    expect(onChange).toHaveBeenCalledWith(5, false)
  })

  it('confirms all in one tap, and says how many will be added', async () => {
    const onConfirm = jest.fn()
    const all = await render(
      <DuplicateReviewList
        pairs={PAIRS}
        separate={[]}
        onChange={jest.fn()}
        onConfirm={onConfirm}
      />
    )
    await fireEvent.press(all.getByText('Confirm all and import'))
    expect(onConfirm).toHaveBeenCalled()

    const some = await render(
      <DuplicateReviewList
        pairs={PAIRS}
        separate={[5]}
        onChange={jest.fn()}
        onConfirm={jest.fn()}
        changed
      />
    )
    expect(some.getByText('Import, adding 1 as new')).toBeTruthy()
    expect(some.getByText('Transactions changed while importing. Check these again.')).toBeTruthy()
  })
})
