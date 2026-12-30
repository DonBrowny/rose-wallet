import type { ReceiptProblem } from '@/types/receipt'
import type { KeepReceiptResult } from '@/types/receipt-store'

interface Chosen {
  /** How many more were chosen than fit. */
  leftOut: number
  /** How many fit when they were chosen. */
  room: number
}

type CountedKind = Extract<ReceiptProblem, { count: number }>['kind']

export function keptCount(results: readonly KeepReceiptResult[]): number {
  return results.filter(({ status }) => status === 'kept').length
}

/** What the user is told of the files they gave: each reason once, however many files it is about. */
export function receiptProblems(results: readonly KeepReceiptResult[], { leftOut, room }: Chosen): ReceiptProblem[] {
  const counts = new Map<CountedKind, number>()
  let isFull = leftOut > 0
  for (const result of results) {
    if (result.status === 'kept') continue
    // Another file took the last place meanwhile. Nothing is said for an expense that is gone: its toast did.
    if (result.reason === 'no-room') isFull = true
    else if (result.reason !== 'expense-gone') counts.set(result.reason, (counts.get(result.reason) ?? 0) + 1)
  }
  const refused = [...counts].map(([kind, count]): ReceiptProblem => ({ kind, count }))
  return isFull ? [{ kind: 'too-many', room, kept: keptCount(results) }, ...refused] : refused
}
