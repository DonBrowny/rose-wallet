import { PATTERN_STATUS, type PatternStatus } from '@/db/schema'
import type { PillStatus } from '@/ui/atoms/status-pill/status-pill.styles'

export type FormatFilter = 'all' | PillStatus

export const FORMAT_FILTERS: readonly FormatFilter[] = ['all', 'needsReview', 'inUse', 'ignored']

export const FORMAT_STATUS: Record<PatternStatus, PillStatus> = {
  [PATTERN_STATUS.NeedsReview]: 'needsReview',
  [PATTERN_STATUS.Approved]: 'inUse',
  [PATTERN_STATUS.Rejected]: 'ignored',
}

export function filterFormats<T extends { status: PatternStatus }>(formats: T[], filter: FormatFilter): T[] {
  return filter === 'all' ? formats : formats.filter(({ status }) => FORMAT_STATUS[status] === filter)
}
