import { parseAmountCell } from '@/utils/statement/parse-amount-cell'
import type { StatementCell } from '@/utils/statement/types'

export interface AmountMarkers {
  crMarker?: string
  drMarker?: string
}

// A number followed by a word such as "Cr", "CR" or "Dr."
const SUFFIX_RE = /^(.*\d)\s*([A-Za-z][A-Za-z.]*)$/

/**
 * The suffixes a single amount column marks credits and debits with ("5,000.00 Cr.",
 * "1,299.00 Dr."), as written in the first value that has one. A suffix starting with
 * C is the credit marker, one starting with D the debit marker.
 */
export function inferAmountMarkers(values: StatementCell[]): AmountMarkers {
  const markers: AmountMarkers = {}
  for (const value of values) {
    if (typeof value !== 'string') continue
    const match = SUFFIX_RE.exec(value.trim())
    if (!match || parseAmountCell(match[1]) === null) continue

    const suffix = match[2]
    const first = suffix[0].toLowerCase()
    if (first === 'c' && markers.crMarker === undefined) markers.crMarker = suffix
    if (first === 'd' && markers.drMarker === undefined) markers.drMarker = suffix
  }
  return markers
}
