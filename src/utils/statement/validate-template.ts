import { normalizeLabel } from './normalize-label'
import type { StatementColumnRole } from './types'

const ROLES: readonly StatementColumnRole[] = ['date', 'narration', 'ref', 'debit', 'credit', 'amount']
const DATE_TOKEN_RE = /yyyy|yy|MM|M|dd|d/g

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function dateFormatProblems(format: string): string[] {
  const tokens = format.match(DATE_TOKEN_RE) ?? []
  const count = (letter: string) => tokens.filter((token) => token.startsWith(letter)).length
  const problems: string[] = []
  if (count('d') !== 1 || count('M') !== 1 || count('y') !== 1) {
    problems.push(`date format "${format}" needs exactly one day (d, dd), month (M, MM) and year (yy, yyyy) token`)
  }
  if (/[a-z]/i.test(format.replace(DATE_TOKEN_RE, ''))) {
    problems.push(`date format "${format}" has letters other than d, dd, M, MM, yy, yyyy`)
  }
  return problems
}

function columnProblems(columns: unknown[]): string[] {
  const problems: string[] = []
  const roles = new Set<string>()
  const headers = new Set<string>()

  columns.forEach((column, i) => {
    const at = `columns[${i}]`
    if (!isRecord(column)) {
      problems.push(`${at} must be an object`)
      return
    }
    if (!ROLES.includes(column.role as StatementColumnRole)) {
      problems.push(`${at} role ${JSON.stringify(column.role)} is not one of ${ROLES.join(', ')}`)
    } else if (roles.has(column.role as string)) {
      problems.push(`${at} repeats role "${column.role}"`)
    } else {
      roles.add(column.role as string)
    }

    if (!isNonEmptyString(column.header)) {
      problems.push(`${at} needs a header`)
    } else if (headers.has(normalizeLabel(column.header))) {
      problems.push(`${at} repeats header "${column.header}"`)
    } else {
      headers.add(normalizeLabel(column.header))
    }

    if (column.role === 'date') {
      if (!isNonEmptyString(column.format)) problems.push(`${at} (date) needs a format such as "dd/MM/yy"`)
      else problems.push(...dateFormatProblems(column.format))
    }
    if (column.role === 'amount') {
      for (const key of ['crMarker', 'drMarker'] as const) {
        if (column[key] !== undefined && !isNonEmptyString(column[key])) {
          problems.push(`${at} (amount) ${key} must be non-empty text`)
        }
      }
      const cr = normalizeLabel((column.crMarker as string | undefined) ?? 'CR')
      if (isNonEmptyString(column.drMarker) && normalizeLabel(column.drMarker) === cr) {
        problems.push(`${at} (amount) crMarker and drMarker must differ`)
      }
    }
  })

  if (!roles.has('date')) problems.push('columns need a "date" column')
  if (!roles.has('narration')) problems.push('columns need a "narration" column')
  if (!roles.has('debit') && !roles.has('amount')) problems.push('columns need a "debit" column or one "amount" column')
  if (roles.has('amount') && (roles.has('debit') || roles.has('credit'))) {
    problems.push('columns use either one "amount" column or "debit"/"credit" columns, not both')
  }
  return problems
}

function metaProblems(meta: unknown): string[] {
  if (!Array.isArray(meta)) return ['meta must be a list']
  const problems: string[] = []
  const fields = new Set<string>()
  meta.forEach((entry, i) => {
    const at = `meta[${i}]`
    if (!isRecord(entry)) {
      problems.push(`${at} must be an object`)
      return
    }
    if (!isNonEmptyString(entry.label)) problems.push(`${at} needs a label`)
    if (!isNonEmptyString(entry.field)) problems.push(`${at} needs a field`)
    else if (fields.has(entry.field)) problems.push(`${at} repeats field "${entry.field}"`)
    else fields.add(entry.field)
  })
  return problems
}

/** Problems that stop a template from parsing a statement. Empty when the template is valid. */
export function validateTemplate(template: unknown): string[] {
  if (!isRecord(template)) return ['template must be an object']

  const problems: string[] = []
  for (const key of ['id', 'name', 'bank'] as const) {
    if (!isNonEmptyString(template[key])) problems.push(`${key} must be non-empty text`)
  }
  if (template.sheet !== undefined && !(Number.isInteger(template.sheet) && (template.sheet as number) >= 0)) {
    problems.push('sheet must be a whole number, 0 or more')
  }
  if (!Array.isArray(template.columns) || template.columns.length === 0) {
    problems.push('columns must be a non-empty list')
  } else {
    problems.push(...columnProblems(template.columns))
  }
  if (template.meta !== undefined) problems.push(...metaProblems(template.meta))
  return problems
}
