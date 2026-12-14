import { normalizeLabel } from '@/utils/statement/normalize-label'
import type { StatementCell, StatementColumnIndex, StatementColumnRole } from '@/utils/statement/types'

// Words a header holds for each role, in the order roles are tried
const ROLE_WORDS: readonly [StatementColumnRole, RegExp][] = [
  ['date', /\bdate\b/],
  ['narration', /\b(narration|description|details|particulars|remarks)\b/],
  ['ref', /\b(ref|reference|chq|cheque|utr)\b/],
  ['debit', /\b(debit|withdrawals?|dr)\b/],
  ['credit', /\b(credit|deposits?|cr)\b/],
  ['amount', /\bamount\b/],
]

function roleForLabel(label: string): StatementColumnRole | null {
  const matches = ROLE_WORDS.filter(([, words]) => words.test(label)).map(([role]) => role)
  // "Dr/Cr" marks the direction of another column: not an amount column itself
  if (matches.includes('debit') && matches.includes('credit')) return null
  return matches[0] ?? null
}

/**
 * Guess each column's role from the header row's labels, as a starting point the user
 * corrects. A role goes to the first column that names it ("Txn Date" before "Value Date").
 * Debit/credit columns win over a single amount column.
 */
export function suggestColumnRoles(headerRow: StatementCell[]): StatementColumnIndex {
  const roles: StatementColumnIndex = {}
  Array.from(headerRow).forEach((cell, columnIndex) => {
    const role = roleForLabel(normalizeLabel(cell))
    if (role && roles[role] === undefined) roles[role] = columnIndex
  })
  if (roles.debit !== undefined || roles.credit !== undefined) delete roles.amount
  return roles
}
