import type { ReceiptProblem } from '@/types/receipt'
import {
  addReceiptLabel,
  deletedWithReceipts,
  keepingReceiptsLabel,
  photoKeptMessage,
  RECEIPT_SIZE_LIMIT,
  receiptCountLabel,
  receiptPaperLabel,
  receiptPaperLine,
  receiptPreviewLabel,
  receiptProblemToast,
  RECEIPTS_FULL,
  receiptsAddedLabel,
  receiptsDeletedToo,
  receiptsJoinedMessage,
  receiptsNotKept,
  receiptsThatFit,
  receiptsSettingLine,
  receiptTitle,
  removeReceiptQuestion,
} from './receipt-words'
import { MAX_RECEIPT_BYTES, MAX_RECEIPTS } from './receipt-limits'

const ADDED = new Date(2026, 11, 12, 19, 5)

it('says the limits it checks', () => {
  expect(RECEIPT_SIZE_LIMIT).toBe('Up to 50 MB each')
  expect(MAX_RECEIPT_BYTES).toBe(52_428_800)
  // "Five is the most." is written out.
  expect(MAX_RECEIPTS).toBe(5)
  expect(RECEIPTS_FULL).toContain('Five is the most.')
})

it('names a receipt by its number, and the only one by none', () => {
  expect(receiptTitle({ index: 1, total: 3 })).toBe('Receipt 2 of 3')
  expect(receiptTitle({ index: 0, total: 1 })).toBe('Receipt')
  expect(receiptPreviewLabel('pdf', { index: 1, total: 3 })).toBe('Receipt 2 of 3, PDF')
  expect(receiptPreviewLabel('photo', { index: 0, total: 1 })).toBe('Receipt, photo')
})

it.each([
  ['photo', 1, 'Receipt 2 of 3, a photo, added 12 December 2026', 'Photo · added 12 Dec 2026'],
  ['pdf', 2, 'Receipt 2 of 3, a PDF of 2 pages, added 12 December 2026', 'PDF · page 1 of 2 · added 12 Dec 2026'],
  // One page, and a number of pages that is not known yet.
  ['pdf', 1, 'Receipt 2 of 3, a PDF, added 12 December 2026', 'PDF · added 12 Dec 2026'],
  ['pdf', 0, 'Receipt 2 of 3, a PDF, added 12 December 2026', 'PDF · added 12 Dec 2026'],
] as const)('says what an opened %s of %i pages is', (kind, pages, label, line) => {
  expect(receiptPaperLabel(kind, { index: 1, total: 3 }, pages, ADDED)).toBe(label)
  expect(receiptPaperLine(kind, 0, pages, ADDED)).toBe(line)
})

it('counts in the plural, and one in the singular', () => {
  expect([1, 3, 1204].map(receiptCountLabel)).toEqual(['1 receipt', '3 receipts', '1,204 receipts'])
  expect([1, 2].map(addReceiptLabel)).toEqual(['Add a receipt. 1 more fits.', 'Add a receipt. 2 more fit.'])
  expect([1, 2].map(keepingReceiptsLabel)).toEqual(['Keeping 1 receipt', 'Keeping 2 receipts'])
  expect([0, 1, 3].map(deletedWithReceipts)).toEqual([
    '',
    ', and its receipt is deleted with it',
    ', and its 3 receipts are deleted with it',
  ])
  expect([undefined, 0, 1, 14, 1204].map(receiptsSettingLine)).toEqual([
    undefined,
    'None yet · add one from an expense',
    '1 · kept with its expense',
    '14 · kept with their expenses',
    '1,204 · kept with their expenses',
  ])
})

it('says what was added, with how many the expense has', () => {
  expect(receiptsAddedLabel(2, 3)).toBe('2 receipts added. 3 of 5.')
  expect(receiptsAddedLabel(1, 1)).toBe('1 receipt added. 1 of 5.')
  expect(photoKeptMessage('Kaveri Electronics', 5539)).toBe('Your photo is with Kaveri Electronics · ₹5,539')
})

it('says at the end of a question what goes with the expenses', () => {
  expect(receiptsDeletedToo(0, 'them')).toBe('')
  expect(receiptsDeletedToo(1, 'it')).toBe(' The receipt kept with it is deleted too.')
  expect(receiptsDeletedToo(2, 'them')).toBe(' The 2 receipts kept with them are deleted too.')
})

it('asks before it removes one, with the amount of the expense that stays', () => {
  expect(removeReceiptQuestion(111111.5)).toMatchObject({
    title: 'Remove this receipt?',
    message: 'The ₹1,11,111.50 expense stays. The receipt is deleted from Rose and can’t be brought back.',
    confirmLabel: 'Remove',
    destructive: true,
    icon: null,
  })
})

it.each<[ReceiptProblem, string]>([
  [{ kind: 'too-large', count: 1 }, 'That file is larger than 50 MB. Try a smaller file.'],
  [{ kind: 'too-large', count: 2 }, '2 files are larger than 50 MB. Try smaller files.'],
  [{ kind: 'unsupported', count: 1 }, 'Rose keeps images and PDFs. That file is neither.'],
  [{ kind: 'unsupported', count: 2 }, 'Rose keeps images and PDFs. 2 files are neither.'],
  [{ kind: 'locked', count: 1 }, 'That PDF needs a password, so Rose can’t keep it.'],
  [{ kind: 'locked', count: 3 }, '3 PDFs need a password, so Rose can’t keep them.'],
  [{ kind: 'unreadable', count: 1 }, 'Rose couldn’t read that file. Try another copy of it.'],
  [{ kind: 'unreadable', count: 2 }, 'Rose couldn’t read 2 files. Try other copies of them.'],
  [{ kind: 'too-many', room: 2, kept: 2 }, 'Only 2 more fit, so Rose kept the first 2.'],
  [{ kind: 'too-many', room: 2, kept: 1 }, 'Only 2 more fit, so Rose looked at the first 2.'],
  [{ kind: 'too-many', room: 2, kept: 1, waiting: 1 }, 'Only 2 more fit, so Rose took the first 2.'],
  [{ kind: 'too-many', room: 3, kept: 1, waiting: 1 }, 'Only 3 more fit, so Rose looked at the first 3.'],
  [{ kind: 'too-many', room: 1, kept: 0 }, 'Only 1 more fits, so Rose looked at the first one.'],
  [{ kind: 'too-many', room: 1, kept: 1 }, 'Only 1 more fits, so Rose kept the first one.'],
  [{ kind: 'no-room', count: 1 }, 'Five receipts is the most, so Rose couldn’t keep that one.'],
  [{ kind: 'no-room', count: 2 }, 'Five receipts is the most, so Rose couldn’t keep 2 more.'],
  [{ kind: 'phone-full', count: 1 }, 'This phone is short of space, so Rose couldn’t keep the receipt.'],
  [{ kind: 'phone-full', count: 2 }, 'This phone is short of space, so Rose couldn’t keep 2 receipts.'],
  [{ kind: 'no-camera' }, 'No camera app answered. Choose files instead.'],
  [{ kind: 'not-removed' }, 'Couldn’t remove the receipt'],
  [{ kind: 'not-shared' }, 'Couldn’t share the receipt'],
])('says why, as a warning: %j', (problem, message) => {
  expect(receiptProblemToast(problem)).toEqual({ message, tone: 'warning' })
})

describe('"Already recorded?" for a typed expense with receipts', () => {
  it.each([
    [0, 5, undefined],
    [3, 2, undefined],
    [4, 2, 'It has 4 receipts already, so only the first of your 2 will be kept.'],
    [1, 5, 'It has 1 receipt already, so only the first 4 of your 5 will be kept.'],
    [5, 1, 'It has 5 receipts already, so yours won’t be kept.'],
    [5, 3, 'It has 5 receipts already, so your 3 won’t be kept.'],
  ])('with %d on the recorded one and %d more', (recorded, added, line) => {
    expect(receiptsThatFit({ recorded, added })).toBe(line)
  })

  it('says that nothing is kept with one that stays deleted', () => {
    expect(receiptsNotKept(0)).toBeUndefined()
    expect(receiptsNotKept(1)).toBe('If you leave it deleted, your receipt isn’t kept.')
    expect(receiptsNotKept(2)).toBe('If you leave it deleted, your 2 receipts aren’t kept.')
  })

  it('says where they are after Same expense', () => {
    expect(receiptsJoinedMessage(1, 'Uber', 312)).toBe('Your receipt is with Uber · ₹312')
    expect(receiptsJoinedMessage(2, 'Uber', 1312.5)).toBe('Your 2 receipts are with Uber · ₹1,312.50')
  })
})
