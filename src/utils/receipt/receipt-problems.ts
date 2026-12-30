import type { ReceiptProblem } from '@/types/receipt'
import type { RefusedReceipt } from '@/types/receipt-store'

/** What became of a file: a receipt of an expense, or one that waits until its expense is saved. */
export type ReceiptResult = { status: 'kept' } | RefusedReceipt

interface Chosen {
  /** How many more were chosen than fit. */
  leftOut: number
  /** How many fit when they were chosen. */
  room: number
  /** How many of those are still being stored. */
  waiting?: number
}

type CountedKind = Extract<ReceiptProblem, { count: number }>['kind']

export function keptCount(results: readonly ReceiptResult[]): number {
  return results.filter(({ status }) => status === 'kept').length
}

/** What the user is told of the files they gave: each reason once, however many files it is about. */
export function receiptProblems(
  results: readonly ReceiptResult[],
  { leftOut, room, waiting = 0 }: Chosen
): ReceiptProblem[] {
  const counts = new Map<CountedKind, number>()
  let isFull = leftOut > 0
  for (const result of results) {
    if (result.status === 'kept') continue
    // Another file took the last place meanwhile. Nothing is said for an expense that is gone: its toast did.
    if (result.reason === 'no-room') isFull = true
    else if (result.reason !== 'expense-gone') counts.set(result.reason, (counts.get(result.reason) ?? 0) + 1)
  }
  const refused = [...counts].map(([kind, count]): ReceiptProblem => ({ kind, count }))
  if (!isFull) return refused
  return [{ kind: 'too-many', room, kept: keptCount(results), ...(waiting > 0 && { waiting }) }, ...refused]
}
