import { findClosestHeaderRow } from './find-closest-header-row'
import { findHeaderRow } from './find-header-row'
import type { StatementCell, StatementHeaderCandidate, StatementTemplate } from './types'
import { validateTemplate } from './validate-template'

export interface TemplateMatch {
  template: StatementTemplate
  headerRowIndex: number
}

export interface ClosestTemplate {
  template: StatementTemplate
  /** The template's best row: how many of its headers it holds, and the row's cells. */
  candidate: StatementHeaderCandidate
}

export type TemplateDetection =
  | { kind: 'match'; match: TemplateMatch }
  /** Several templates found all their headers; in the order they were given, so the caller can ask. */
  | { kind: 'several'; matches: TemplateMatch[] }
  /** No template found all its headers. `closest` is null when no row holds any template header. */
  | { kind: 'none'; closest: ClosestTemplate | null }

/** Whether a holds a larger share of its headers than b; on a tie, more headers. */
function isCloser(a: StatementHeaderCandidate, b: StatementHeaderCandidate): boolean {
  const share = a.matched * b.total - b.matched * a.total
  return share > 0 || (share === 0 && a.matched > b.matched)
}

/**
 * Pick the template for a sheet by its header row. Pass user templates first, then
 * defaults: on a tie for closest, the earlier template wins. Invalid templates are skipped.
 */
export function detectTemplate(rows: StatementCell[][], templates: StatementTemplate[]): TemplateDetection {
  const valid = templates.filter((template) => validateTemplate(template).length === 0)

  const matches: TemplateMatch[] = []
  for (const template of valid) {
    const header = findHeaderRow(rows, template.columns)
    if (header) matches.push({ template, headerRowIndex: header.rowIndex })
  }
  if (matches.length === 1) return { kind: 'match', match: matches[0] }
  if (matches.length > 1) return { kind: 'several', matches }

  let closest: ClosestTemplate | null = null
  for (const template of valid) {
    const candidate = findClosestHeaderRow(rows, template.columns)
    if (candidate && (!closest || isCloser(candidate, closest.candidate))) closest = { template, candidate }
  }
  return { kind: 'none', closest }
}
