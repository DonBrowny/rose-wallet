import { isBlankCell } from './is-blank-cell'
import { normalizeLabel } from './normalize-label'
import type {
  StatementCell,
  StatementColumn,
  StatementColumnRole,
  StatementMetaField,
  StatementTemplate,
} from './types'
import { validateTemplate } from './validate-template'

export interface ColumnMapping {
  /** Index of the column in the header row. */
  columnIndex: number
  role: StatementColumnRole
  /** Date column only. */
  format?: string
  /** Amount column only. */
  crMarker?: string
  /** Amount column only. */
  drMarker?: string
}

export interface TemplateMapping {
  id: string
  name: string
  bank: string
  sheet?: number
  /** The header row's cells, as in the sheet. */
  headerRow: StatementCell[]
  columns: ColumnMapping[]
  meta?: StatementMetaField[]
}

export type TemplateBuildResult = { ok: true; template: StatementTemplate } | { ok: false; problems: string[] }

function buildColumn(mapping: ColumnMapping, header: string): StatementColumn {
  const column: StatementColumn = { role: mapping.role, header }
  if (mapping.role === 'date' && mapping.format !== undefined) column.format = mapping.format
  if (mapping.role === 'amount') {
    if (mapping.crMarker !== undefined) column.crMarker = mapping.crMarker
    if (mapping.drMarker !== undefined) column.drMarker = mapping.drMarker
  }
  return column
}

/**
 * Turn "this column of the header row has this role" into a template, then validate it.
 * Options that do not apply to a role (a format on a narration column) are dropped.
 */
export function buildTemplateFromMapping(mapping: TemplateMapping): TemplateBuildResult {
  const labels = Array.from(mapping.headerRow, normalizeLabel)
  const problems: string[] = []
  const columns: StatementColumn[] = []

  for (const column of mapping.columns) {
    const at = `column ${column.columnIndex + 1} (${column.role})`
    const cell = mapping.headerRow[column.columnIndex]
    if (isBlankCell(cell)) {
      problems.push(`${at} has no header text`)
      continue
    }
    const header = String(cell).trim().replace(/\s+/g, ' ')
    // The parser reads the first column with a header, so a repeat earlier in the row would win
    const firstIndex = labels.indexOf(normalizeLabel(header))
    if (firstIndex !== column.columnIndex) {
      problems.push(`${at} header "${header}" also heads column ${firstIndex + 1}, which the parser would read instead`)
      continue
    }
    columns.push(buildColumn(column, header))
  }
  if (problems.length > 0) return { ok: false, problems }

  const template: StatementTemplate = {
    id: mapping.id,
    name: mapping.name,
    bank: mapping.bank,
    ...(mapping.sheet !== undefined && { sheet: mapping.sheet }),
    columns,
    ...(mapping.meta !== undefined && { meta: mapping.meta }),
  }

  const invalid = validateTemplate(template)
  return invalid.length > 0 ? { ok: false, problems: invalid } : { ok: true, template }
}
