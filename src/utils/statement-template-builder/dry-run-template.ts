import { buildTemplateFromMapping, type ColumnMapping } from '@/utils/statement/build-template-from-mapping'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type {
  ParsedStatementRow,
  StatementColumnRole,
  StatementTemplate,
  StatementWarning,
} from '@/utils/statement/types'
import { dateFormatInference, resolvedDateFormat, type TemplateBuilderState } from './template-builder-state'

export type TemplateDryRun =
  | { ok: true; template: StatementTemplate; rows: ParsedStatementRow[]; warnings: StatementWarning[] }
  | { ok: false; problems: string[] }

// Stand-ins while the user has not typed a name or bank yet, so the rows can be read before
const UNNAMED = 'Untitled'

function columnMappings(state: TemplateBuilderState): ColumnMapping[] {
  const format = resolvedDateFormat(state, dateFormatInference(state)) ?? undefined
  return (Object.entries(state.roles) as [StatementColumnRole, number][])
    .map(([role, columnIndex]): ColumnMapping => {
      if (role === 'date') return { role, columnIndex, format }
      if (role !== 'amount') return { role, columnIndex }
      const drMarker = state.drMarker.trim()
      return { role, columnIndex, crMarker: state.crMarker.trim() || 'CR', ...(drMarker ? { drMarker } : {}) }
    })
    .sort((a, b) => a.columnIndex - b.columnIndex)
}

/**
 * Build the template from the builder's choices and parse the statement with it, to show
 * what an import would read. Fails with the validator's problems, or when no row is read.
 */
export function dryRunTemplate(state: TemplateBuilderState): TemplateDryRun {
  if (state.headerRowIndex === null) return { ok: false, problems: ['Choose the header row.'] }

  const built = buildTemplateFromMapping({
    id: state.base?.id ?? 'new-template',
    name: state.name.trim() || UNNAMED,
    bank: state.bank.trim() || UNNAMED,
    headerRow: Array.from(state.rows[state.headerRowIndex] ?? []),
    columns: columnMappings(state),
    ...(state.base?.meta && { meta: state.base.meta }),
  })
  if (!built.ok) return { ok: false, problems: built.problems }

  const parsed = parseStatementRows(state.rows, built.template)
  if (!parsed.ok) {
    return {
      ok: false,
      problems:
        parsed.error.code === 'invalid-template' ? parsed.error.problems : ['The header row could not be found.'],
    }
  }
  if (parsed.rows.length === 0) {
    return { ok: false, problems: ['No transactions were read. Check the header row and the columns.'] }
  }
  return { ok: true, template: built.template, rows: parsed.rows, warnings: parsed.warnings }
}

/** The template to save: the dry run's, with the name and bank typed. Null while either is blank or the run failed. */
export function savableTemplate(state: TemplateBuilderState, dryRun: TemplateDryRun): StatementTemplate | null {
  const name = state.name.trim()
  const bank = state.bank.trim()
  if (!dryRun.ok || !name || !bank) return null
  return { ...dryRun.template, name, bank }
}
