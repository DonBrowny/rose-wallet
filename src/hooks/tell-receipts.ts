import type { ToastRequest } from '@/ui/molecules/toast/toast-host'
import { keptCount, receiptProblems, type ReceiptResult } from '@/utils/receipt/receipt-problems'
import { receiptProblemToast, receiptsAddedLabel } from '@/utils/receipt/receipt-words'
import { AccessibilityInfo } from 'react-native'

/**
 * What became of the files of one choice is told together, but the first of it no later than this: a cloud file can take
 * minutes, and the reason why another one was refused must not wait for it.
 */
export const TOLD_WITHIN = 3000

export interface ToldFiles {
  count: number
  /** How many more were chosen than fit. */
  leftOut?: number
  /** How many fit when they were chosen. */
  room?: number
}

type Tell = (results: readonly ReceiptResult[], chosen: { leftOut: number; room: number; waiting: number }) => void

/** Gathers what becomes of the files of one choice, and has it told in groups of TOLD_WITHIN. */
export function toldTogether({ count, leftOut = 0, room = count }: ToldFiles, tell: Tell) {
  let isLeftOutTold = leftOut === 0
  let waiting = count
  let results: ReceiptResult[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  const tellSoon = () => {
    timer ??= setTimeout(tellNow, TOLD_WITHIN)
  }
  function tellNow() {
    clearTimeout(timer)
    timer = undefined
    tell(results, { leftOut: isLeftOutTold ? 0 : leftOut, room, waiting })
    results = []
    isLeftOutTold = true
  }
  if (!isLeftOutTold) tellSoon()

  return {
    add(result: ReceiptResult) {
      waiting -= 1
      results.push(result)
      tellSoon()
    },
    /** Every file has its result. */
    end: tellNow,
  }
}

/**
 * The toasts of one group. TalkBack hears of what was added, with the first of them, in one announcement: it would break
 * off the first of two. `total` is how many receipts there are now, or null when the user is not there to hear it.
 */
export function receiptToasts(
  results: readonly ReceiptResult[],
  chosen: { leftOut: number; room: number; waiting?: number },
  total: number | null
): ToastRequest[] {
  const toasts: ToastRequest[] = receiptProblems(results, chosen).map(receiptProblemToast)
  const added = keptCount(results)
  if (added > 0 && total !== null) {
    const [first] = toasts
    AccessibilityInfo.announceForAccessibility(
      [receiptsAddedLabel(added, total), first?.message].filter(Boolean).join(' ')
    )
    if (first) first.isSpokenElsewhere = true
  }
  return toasts
}
