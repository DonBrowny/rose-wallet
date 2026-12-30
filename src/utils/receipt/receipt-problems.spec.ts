import type { KeptReceipt } from '@/types/receipt'
import type { KeepReceiptResult, ReceiptRefusal } from '@/types/receipt-store'
import { keptCount, receiptProblems } from './receipt-problems'

const KEPT: KeepReceiptResult = {
  status: 'kept',
  receipt: { id: 1, kind: 'photo', image: null, addedAt: new Date(2026, 11, 12) } satisfies KeptReceipt,
}
const refused = (reason: ReceiptRefusal): KeepReceiptResult => ({ status: 'refused', reason })
const ALL_FIT = { leftOut: 0, room: 5 }

it('has nothing to say of files that are all kept', () => {
  expect(receiptProblems([KEPT, KEPT], ALL_FIT)).toEqual([])
  expect(keptCount([KEPT, refused('locked'), KEPT])).toBe(2)
})

it('says each reason once, with how many files it is about', () => {
  const results = [refused('too-large'), KEPT, refused('locked'), refused('too-large')]
  expect(receiptProblems(results, ALL_FIT)).toEqual([
    { kind: 'too-large', count: 2 },
    { kind: 'locked', count: 1 },
  ])
})

it('says first that more were chosen than fit, and how many of those are kept', () => {
  expect(receiptProblems([KEPT, refused('unreadable')], { leftOut: 1, room: 2 })).toEqual([
    { kind: 'too-many', room: 2, kept: 1 },
    { kind: 'unreadable', count: 1 },
  ])
})

it('says how many of the first ones are still being stored', () => {
  expect(receiptProblems([KEPT], { leftOut: 1, room: 2, waiting: 1 })).toEqual([
    { kind: 'too-many', room: 2, kept: 1, waiting: 1 },
  ])
})

it('says that no more fit when another file took the last place meanwhile', () => {
  expect(receiptProblems([KEPT, refused('no-room')], { leftOut: 0, room: 2 })).toEqual([{ kind: 'no-room', count: 1 }])
  expect(receiptProblems([], { leftOut: 2, room: 0 })).toEqual([{ kind: 'no-room', count: 2 }])
  expect(receiptProblems([KEPT, refused('no-room')], { leftOut: 1, room: 2 })).toEqual([
    { kind: 'too-many', room: 2, kept: 1 },
    { kind: 'no-room', count: 1 },
  ])
})

it('says nothing of an expense that is gone', () => {
  expect(receiptProblems([refused('expense-gone')], ALL_FIT)).toEqual([])
})
