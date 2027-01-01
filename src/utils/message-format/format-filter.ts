import { PATTERN_STATUS, type PatternStatus } from '@/db/schema'
import type { PillStatus } from '@/ui/atoms/status-pill/status-pill.styles'

export type FormatFilter = 'all' | PillStatus

export const FORMAT_FILTERS: readonly FormatFilter[] = ['all', 'needsReview', 'inUse', 'ignored']

export const FORMAT_STATUS: Record<PatternStatus, PillStatus> = {
  [PATTERN_STATUS.NeedsReview]: 'needsReview',
  [PATTERN_STATUS.Approved]: 'inUse',
  [PATTERN_STATUS.Rejected]: 'ignored',
}

const STATUS_ORDER: readonly PatternStatus[] = [
  PATTERN_STATUS.NeedsReview,
  PATTERN_STATUS.Approved,
  PATTERN_STATUS.Rejected,
]

/**
 * Needs review, then in use, then ignored; in each, the format with the most messages first. Among those in use, one
 * that stopped reading its newest messages comes first (#283).
 */
export function sortFormats<T extends { status: PatternStatus; messages: number; stoppedReading?: boolean }>(
  formats: readonly T[]
): T[] {
  return [...formats].sort(
    (a, b) =>
      STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
      Number(b.stoppedReading ?? false) - Number(a.stoppedReading ?? false) ||
      b.messages - a.messages
  )
}

export function filterFormats<T extends { status: PatternStatus }>(formats: T[], filter: FormatFilter): T[] {
  return filter === 'all' ? formats : formats.filter(({ status }) => FORMAT_STATUS[status] === filter)
}
