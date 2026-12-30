import type { ReceiptKind, ReceiptProblem } from '@/types/receipt'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatAmount } from '@/utils/formatter/format-amount'
import { MAX_RECEIPT_MB, MAX_RECEIPTS } from './receipt-limits'

// Every word about receipts that depends on something, and those that more than one place says. The rest is in the views.

export const ADD_RECEIPT = 'Add a receipt'
export const RECEIPT_SIZE_LIMIT = `Up to ${MAX_RECEIPT_MB} MB each`
export const RECEIPTS_KEPT = 'Kept encrypted on this phone'
export const RECEIPTS_FULL = 'Kept encrypted on this phone. Five is the most.'
/** The toast after a cross on New expense, with Undo. */
export const RECEIPT_TAKEN_OFF = 'Receipt taken off'

const KIND_WORDS: Record<ReceiptKind, { label: string; line: string }> = {
  photo: { label: 'photo', line: 'Photo' },
  pdf: { label: 'PDF', line: 'PDF' },
}

/** "3 of 5" */
export function receiptCountOf(count: number): string {
  return `${count} of ${MAX_RECEIPTS}`
}

/** "3 receipts" */
export function receiptCountLabel(count: number): string {
  return count === 1 ? '1 receipt' : `${count.toLocaleString('en-IN')} receipts`
}

/** "Add a receipt. 2 more fit.": what TalkBack says of the place to add, beside the receipts that are there. */
export function addReceiptLabel(room: number): string {
  return `${ADD_RECEIPT}. ${room} more ${room === 1 ? 'fits' : 'fit'}.`
}

export function keepingReceiptsLabel(count: number): string {
  return `Keeping ${receiptCountLabel(count)}`
}

/** Which receipt of an expense, from 0. */
export interface ReceiptPosition {
  index: number
  total: number
}

/** "Receipt 2 of 3"; "Receipt" for the only one. */
export function receiptTitle({ index, total }: ReceiptPosition): string {
  return total > 1 ? `Receipt ${index + 1} of ${total}` : 'Receipt'
}

/** "Receipt 2 of 3, PDF" */
export function receiptPreviewLabel(kind: ReceiptKind, position: ReceiptPosition): string {
  return `${receiptTitle(position)}, ${KIND_WORDS[kind].label}`
}

/**
 * What TalkBack says of the opened paper: "Receipt 2 of 3, a photo, added 12 December 2026". Rose cannot read out what is
 * on it. `pages` is 0 until it is known.
 */
export function receiptPaperLabel(kind: ReceiptKind, position: ReceiptPosition, pages: number, addedAt: Date): string {
  const what = kind === 'pdf' && pages > 1 ? `a PDF of ${pages} pages` : `a ${KIND_WORDS[kind].label}`
  const month = addedAt.toLocaleDateString('en-US', { month: 'long' })
  return `${receiptTitle(position)}, ${what}, added ${addedAt.getDate()} ${month} ${addedAt.getFullYear()}`
}

/** "PDF · page 1 of 2 · added 12 Dec 2026". `page` is from 0; a paper of one page has none to name. */
export function receiptPaperLine(kind: ReceiptKind, page: number, pages: number, addedAt: Date): string {
  const inView = kind === 'pdf' && pages > 1 ? [`page ${page + 1} of ${pages}`] : []
  return [KIND_WORDS[kind].line, ...inView, `added ${formatDayMonthYear(addedAt)}`].join(' · ')
}

/** The question of the bin on an opened receipt. */
export function removeReceiptQuestion(amount: number) {
  return {
    title: 'Remove this receipt?',
    message: `The ₹${formatAmount(amount)} expense stays. The receipt is deleted from Rose and can’t be brought back.`,
    confirmLabel: 'Remove',
    destructive: true,
    icon: null,
  }
}

/** The end of "It comes off your totals straight away" in the question about deleting an expense. */
export function deletedWithReceipts(count: number): string {
  if (count === 0) return ''
  return count === 1 ? ', and its receipt is deleted with it' : `, and its ${count} receipts are deleted with it`
}

/** The second line of Receipts in Settings. Nothing while the count loads. */
export function receiptsSettingLine(count?: number): string | undefined {
  if (count === undefined) return undefined
  if (count === 0) return 'None yet · add one from an expense'
  return count === 1 ? '1 · kept with its expense' : `${count.toLocaleString('en-IN')} · kept with their expenses`
}

function problemMessage(problem: ReceiptProblem): string {
  switch (problem.kind) {
    case 'too-large':
      return problem.count === 1
        ? `That file is larger than ${MAX_RECEIPT_MB} MB. Try a smaller file.`
        : `${problem.count} files are larger than ${MAX_RECEIPT_MB} MB. Try smaller files.`
    case 'unsupported':
      return 'Rose keeps images and PDFs. That file is neither.'
    case 'locked':
      return 'That PDF needs a password, so Rose can’t keep it.'
    case 'unreadable':
      return 'Rose couldn’t read that file. Try another copy of it.'
    case 'too-many':
      return problem.kept === 1
        ? 'Only 1 more fits, so Rose kept the first one.'
        : `Only ${problem.kept} more fit, so Rose kept the first ${problem.kept}.`
    case 'phone-full':
      return 'This phone is short of space, so Rose couldn’t keep the receipt.'
    case 'no-camera':
      return 'No camera app answered. Choose files instead.'
    case 'not-removed':
      return 'Couldn’t remove the receipt'
    case 'not-shared':
      return 'Couldn’t share the receipt'
  }
}

/** What Rose says when something goes wrong with a receipt (91): `showToast(receiptProblemToast({ kind: 'locked' }))`. */
export function receiptProblemToast(problem: ReceiptProblem): { message: string; tone: 'warning' } {
  return { message: problemMessage(problem), tone: 'warning' }
}
