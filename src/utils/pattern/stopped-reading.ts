import { isCompletedSpend } from './is-transaction-candidate'
import { findFormat, formatQueryOf, type TriageContext, type TriagePattern } from './triage-sms'

/** How many of a format's newest messages no format may read before Rose says that it stopped reading (#283). */
export const UNREAD_IN_A_ROW = 3

/**
 * Whether an approved format stopped reading: its three newest messages are completed spends, and no format in use or
 * in review reads any of them. One unread message proves nothing: of public messages that were alike, two in three were
 * not read by each other's template. A reversal, a payment on hold or money in is no completed spend, and a message an
 * ignored format holds back was set aside by the user: either says nothing. So does a bank that sends the old and the
 * new words in turn: three in a row never happens. `newest`: the bodies of the format's messages, newest first.
 * `context`: every format, as triage has them.
 */
export function hasStoppedReading<P extends TriagePattern>(
  newest: readonly string[],
  context: TriageContext<P>
): boolean {
  if (newest.length < UNREAD_IN_A_ROW) return false
  return newest.slice(0, UNREAD_IN_A_ROW).every((body) => {
    if (!isCompletedSpend(body)) return false
    const match = findFormat(formatQueryOf(body), context)
    if (match?.ignored) return false
    return !match?.reading?.amount
  })
}
