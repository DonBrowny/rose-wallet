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

/** What TalkBack hears once files are stored: "2 receipts added. 3 of 5." */
export function receiptsAddedLabel(added: number, total: number): string {
  return `${receiptCountLabel(added)} added. ${receiptCountOf(total)}.`
}

/** What TalkBack hears after Remove, before what is shown then. */
export const RECEIPT_REMOVED = 'Receipt removed'

/** The toast on Home for a photo that was taken after Android had ended Rose. */
export function photoKeptMessage(title: string, amount: number): string {
  return `Your photo is with ${title} · ₹${formatAmount(amount)}`
}

export function keepingReceiptsLabel(count: number): string {
  return `Keeping ${receiptCountLabel(count)}`
}

/** Under "Saving your expense…", while a cloud app still fetches a file. */
export function waitingForReceiptsNote(count: number): string {
  return `Waiting for ${count === 1 ? 'a receipt' : `${count} receipts`} to arrive`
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

/** What a question about taking expenses out of the ledger for good calls them, after its own text. */
export type KeptWith = 'it' | 'them' | 'what Rose added' | 'that transaction'

/** The end of such a question: " The 2 receipts kept with them are deleted too." Nothing when there are none. */
export function receiptsDeletedToo(count: number, keptWith: KeptWith): string {
  if (count === 0) return ''
  return count === 1
    ? ` The receipt kept with ${keptWith} is deleted too.`
    : ` The ${receiptCountLabel(count)} kept with ${keptWith} are deleted too.`
}

/**
 * Under "Already recorded?", for an expense that was typed in with receipts: which of them "Same expense" keeps, when the
 * recorded one has no room for all. Undefined when it has.
 */
export function receiptsThatFit({ recorded, added }: { recorded: number; added: number }): string | undefined {
  const room = Math.max(0, MAX_RECEIPTS - recorded)
  if (added <= room) return undefined
  const has = `It has ${receiptCountLabel(recorded)} already, so`
  if (room === 0) return `${has} ${added === 1 ? 'yours' : `your ${added}`} won’t be kept.`
  return `${has} only the first ${room === 1 ? '' : `${room} `}of your ${added} will be kept.`
}

/** The same for one that the user deleted: "Leave it deleted" keeps nothing. Undefined when there are none any more. */
export function receiptsNotKept(added: number): string | undefined {
  if (added === 0) return undefined
  return `If you leave it deleted, your ${added === 1 ? 'receipt isn’t' : `${added} receipts aren’t`} kept.`
}

/** The toast on Home after "Same expense": where the receipts are now. */
export function receiptsJoinedMessage(count: number, title: string, amount: number): string {
  const what = count === 1 ? 'Your receipt is' : `Your ${count} receipts are`
  return `${what} with ${title} · ₹${formatAmount(amount)}`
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
      return problem.count === 1
        ? 'Rose keeps images and PDFs. That file is neither.'
        : `Rose keeps images and PDFs. ${problem.count} files are neither.`
    case 'locked':
      return problem.count === 1
        ? 'That PDF needs a password, so Rose can’t keep it.'
        : `${problem.count} PDFs need a password, so Rose can’t keep them.`
    case 'unreadable':
      return problem.count === 1
        ? 'Rose couldn’t read that file. Try another copy of it.'
        : `Rose couldn’t read ${problem.count} files. Try other copies of them.`
    case 'too-many': {
      const { room, kept, waiting = 0 } = problem
      // One of the first ones was refused, and another toast says why; or a slow one may still be kept.
      const did = kept === room ? 'kept' : kept + waiting === room ? 'took' : 'looked at'
      return room === 1
        ? `Only 1 more fits, so Rose ${did} the first one.`
        : `Only ${room} more fit, so Rose ${did} the first ${room}.`
    }
    case 'no-room':
      return problem.count === 1
        ? 'Five receipts is the most, so Rose couldn’t keep that one.'
        : `Five receipts is the most, so Rose couldn’t keep ${problem.count} more.`
    case 'phone-full':
      return problem.count === 1
        ? 'This phone is short of space, so Rose couldn’t keep the receipt.'
        : `This phone is short of space, so Rose couldn’t keep ${problem.count} receipts.`
    case 'no-camera':
      return 'No camera app answered. Choose files instead.'
    case 'not-removed':
      return 'Couldn’t remove the receipt'
    case 'not-shared':
      return 'Couldn’t share the receipt'
  }
}

/** What Rose says when something goes wrong with a receipt (91): `showToast(receiptProblemToast({ kind: 'not-shared' }))`. */
export function receiptProblemToast(problem: ReceiptProblem): { message: string; tone: 'warning' } {
  return { message: problemMessage(problem), tone: 'warning' }
}
