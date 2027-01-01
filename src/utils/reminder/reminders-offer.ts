// The line on the result of a late scan that says reminders exist (#290 part 6, #294 part 4): "Your scan before this one
// was 12 days ago. Rose can remind you sooner." A pure function of what is kept.
import { GAP_BEFORE_REMINDER } from './reminders-to-plan'
import { scanAgo } from './scan-ago'

/** On the results of three scans at most. */
export const OFFERED_AT_MOST = 3

export interface OfferFacts {
  /** The start of the scan whose result is shown (SMS.LAST_ADDING_SCAN_AT). */
  scanAt: number | undefined
  /** The last read of the inbox before that scan (SMS.LAST_ADDING_SCAN_READ_BEFORE): none after a first scan. */
  readBefore: number | undefined
  /** Whether reminders are on now, or were ever turned on. */
  everOn: boolean
  /** The scans whose result said it already, by their start. */
  offeredFor: readonly number[]
}

/**
 * The words of the count for the line ("12 days ago"), or null when there is no line: the scan was not 72 hours or more
 * after the one before it (Home's banner and the reminder of a gap count from there), reminders are or were on, or three
 * other scans had it already. A scan that had it keeps it, when the review leads back to its result.
 */
export function remindersOfferAgo({ scanAt, readBefore, everOn, offeredFor }: OfferFacts): string | null {
  if (scanAt === undefined || readBefore === undefined || everOn) return null
  if (scanAt - readBefore < GAP_BEFORE_REMINDER) return null
  if (!offeredFor.includes(scanAt) && offeredFor.length >= OFFERED_AT_MOST) return null
  return scanAgo(new Date(readBefore), new Date(scanAt))
}

/** The kept list of scans that had the line, from its JSON: anything else is none. */
export function toOfferedFor(value: string | undefined): number[] {
  if (!value) return []
  try {
    const list: unknown = JSON.parse(value)
    return Array.isArray(list) ? list.filter((at): at is number => Number.isSafeInteger(at)) : []
  } catch {
    return []
  }
}

/** The list with this scan in it, once. */
export function withOffer(offeredFor: readonly number[], scanAt: number): number[] {
  return offeredFor.includes(scanAt) ? [...offeredFor] : [...offeredFor, scanAt]
}
