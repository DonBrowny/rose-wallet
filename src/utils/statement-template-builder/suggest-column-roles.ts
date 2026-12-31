import { normalizeLabel } from '@/utils/statement/normalize-label'
import { knownRole, NO_KNOWN_HEADINGS, type KnownHeadings } from './known-headings'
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

// A heading of the user's own templates goes first, then one of a built-in template, then the fixed words
const RANK = { own: 0, 'built-in': 1, words: 2 } as const

/**
 * Guess each column's role from the header row's labels, as a starting point the user corrects. A heading one of the
 * templates knows has the role it has there (#286): for each role, a heading of the user's own templates goes first,
 * then one of a built-in template, then the fixed words, and in each the first column that fits ("Txn Date" before
 * "Value Date"). Debit/credit columns win over a single amount column.
 */
export function suggestColumnRoles(
  headerRow: StatementCell[],
  known: KnownHeadings = NO_KNOWN_HEADINGS
): StatementColumnIndex {
  const best: Partial<Record<StatementColumnRole, { columnIndex: number; rank: number }>> = {}
  Array.from(headerRow).forEach((cell, columnIndex) => {
    const label = normalizeLabel(cell)
    const fromTemplate = knownRole(known, label)
    const role = fromTemplate ? fromTemplate.role : roleForLabel(label)
    if (!role) return
    const rank = RANK[fromTemplate ? fromTemplate.from : 'words']
    const current = best[role]
    if (current === undefined || rank < current.rank) best[role] = { columnIndex, rank }
  })
  const roles: StatementColumnIndex = {}
  for (const [role, pick] of Object.entries(best) as [StatementColumnRole, { columnIndex: number }][]) {
    roles[role] = pick.columnIndex
  }
  if (roles.debit !== undefined || roles.credit !== undefined) delete roles.amount
  return roles
}
