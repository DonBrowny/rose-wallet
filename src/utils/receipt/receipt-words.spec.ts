import type { ReceiptProblem } from '@/types/receipt'
import {
  addReceiptLabel,
  deletedWithReceipts,
  keepingReceiptsLabel,
  RECEIPT_SIZE_LIMIT,
  receiptCountLabel,
  receiptPaperLabel,
  receiptPaperLine,
  receiptPreviewLabel,
  receiptProblemToast,
  RECEIPTS_FULL,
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
  [{ kind: 'unsupported' }, 'Rose keeps images and PDFs. That file is neither.'],
  [{ kind: 'locked' }, 'That PDF needs a password, so Rose can’t keep it.'],
  [{ kind: 'unreadable' }, 'Rose couldn’t read that file. Try another copy of it.'],
  [{ kind: 'too-many', kept: 2 }, 'Only 2 more fit, so Rose kept the first 2.'],
  [{ kind: 'too-many', kept: 1 }, 'Only 1 more fits, so Rose kept the first one.'],
  [{ kind: 'phone-full' }, 'This phone is short of space, so Rose couldn’t keep the receipt.'],
  [{ kind: 'no-camera' }, 'No camera app answered. Choose files instead.'],
  [{ kind: 'not-removed' }, 'Couldn’t remove the receipt'],
  [{ kind: 'not-shared' }, 'Couldn’t share the receipt'],
])('says why, as a warning: %j', (problem, message) => {
  expect(receiptProblemToast(problem)).toEqual({ message, tone: 'warning' })
})
