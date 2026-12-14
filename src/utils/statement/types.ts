/** One cell of a sheet, as a spreadsheet reader hands it over. */
export type StatementCell = string | number | boolean | Date | null | undefined

export type StatementColumnRole = 'date' | 'narration' | 'ref' | 'debit' | 'credit' | 'amount'

export interface StatementColumn {
  role: StatementColumnRole
  /** Header label in the statement. Matched after trimming, collapsing whitespace and lowercasing. */
  header: string
  /** Date columns only: tokens d, dd, M, MM, yy, yyyy (e.g. "dd/MM/yy"). */
  format?: string
  /** Single amount column only: suffix that marks a credit. Defaults to "CR". */
  crMarker?: string
  /** Single amount column only: suffix that marks a debit (e.g. "Dr."). Optional; unmarked values are debits. */
  drMarker?: string
}

export interface StatementMetaField {
  /** Output key, e.g. "accountNumber" (which keeps only the last 4 digits). */
  field: string
  /** Text the label cell starts with, e.g. "Account No". */
  label: string
}

export interface StatementTemplate {
  id: string
  name: string
  bank: string
  /** Sheet index in the workbook. Used by the file reader, not by the parser. */
  sheet?: number
  columns: StatementColumn[]
  meta?: StatementMetaField[]
  /** User templates only: id of the bundled default this one is an edited copy of. The copy replaces it. */
  copyOf?: string
}

export type StatementColumnIndex = Partial<Record<StatementColumnRole, number>>

export type StatementTransactionType = 'debit' | 'credit'

export interface StatementRowAmount {
  amount: number
  type: StatementTransactionType
}

export interface ParsedStatementRow {
  /** Index of the row in the input sheet rows (0-based). */
  rowIndex: number
  /** Calendar date, yyyy-MM-dd. Not an instant. */
  date: string
  narration: string
  /** Empty when the template has no ref column or the cell is blank. */
  ref: string
  amount: number
  type: StatementTransactionType
}

export interface StatementWarning {
  code: 'rows-after-footer' | 'ambiguous-amount' | 'unreadable-amount'
  /** Row the warning points at (0-based). */
  rowIndex: number
  message: string
}

export interface StatementHeaderCandidate {
  rowIndex: number
  matched: number
  total: number
  /** The row's non-empty cells, as text. */
  cells: string[]
}

export interface InvalidTemplateError {
  code: 'invalid-template'
  problems: string[]
}

export interface HeaderNotFoundError {
  code: 'header-not-found'
  /** Row that matched the most template headers, or null when none matched any. */
  closest: StatementHeaderCandidate | null
}

export type StatementParseError = InvalidTemplateError | HeaderNotFoundError

export interface StatementParseSuccess {
  ok: true
  headerRowIndex: number
  rows: ParsedStatementRow[]
  meta: Record<string, string>
  warnings: StatementWarning[]
}

export interface StatementParseFailure {
  ok: false
  error: StatementParseError
}

export type StatementParseResult = StatementParseSuccess | StatementParseFailure
