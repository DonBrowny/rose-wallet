import { parseAmountCell } from './parse-amount-cell'
import type { StatementCell } from './types'

const DR_CR_SUFFIX_RE = /\s*(?:dr|cr)\.?$/i

/** Whether a cell reads as an amount, allowing a trailing Dr/Cr marker ("1,299.00 Dr."). */
export function isAmountShapedCell(value: StatementCell): boolean {
  if (typeof value === 'string') return parseAmountCell(value.trim().replace(DR_CR_SUFFIX_RE, '')) !== null
  return parseAmountCell(value) !== null
}
