import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { HEADER_SCAN_LIMIT } from '@/utils/statement/find-header-row'
import { findHeaderRowCandidates } from '@/utils/statement/find-header-row-candidates'
import type { DateFormatInference } from '@/utils/statement/infer-date-format'
import { parseDateText } from '@/utils/statement/parse-date-text'
import { DEFAULT_CR_MARKER } from '@/utils/statement/split-amount'
import type { StatementColumnRole, StatementWarning } from '@/utils/statement/types'
import { cellText, columnSamples } from './cell-text'
import type { TemplateDryRun } from './dry-run-template'
import {
  columnStepProblems,
  columnValues,
  dateFormatInference,
  resolvedDateFormat,
  type TemplateBuilderState,
} from './template-builder-state'

/** The header row step (40, 41): the first rows of the sheet as text, and which look like a header. */
export interface HeaderStepModel {
  /** Rows as text, from the first, up to the rows Rose scans for a header. */
  rows: string[][]
  /** Width of each column of the grid, in dp. */
  columnWidths: number[]
  /** Row indexes that look like a header. */
  candidates: number[]
  selectedRow: number | null
  /** Rows shown before "Show more rows": enough to see the lowest suggested header and a few rows under it. */
  initialRows: number
}

export type ChecklistKey = 'date' | 'description' | 'money'

export interface ChecklistItem {
  key: ChecklistKey
  label: string
  /** The column that does it, or what is still needed: "Posting Date", "mark Credit, or one Amount". */
  detail: string
  done: boolean
}

export interface BuilderColumn {
  columnIndex: number
  header: string
  samples: string[]
  role: StatementColumnRole | null
  /** The app marked this role, and the user has not changed it. */
  detected: boolean
}

export interface DateFormatOption {
  value: string
  /** "Day first · 02-05-2026". */
  label: string
  /** "is 2 May 2026". */
  detail: string
}

export interface AmountMarkers {
  columnIndex: number
  crMarker: string
  drMarker: string
  /** "Rows ending “Cr.” count as money in; everything else as money out." */
  hint: string
}

/** The columns step (42 to 46). */
export interface ColumnsStepModel {
  checklist: ChecklistItem[]
  columns: BuilderColumn[]
  /** The question when the date samples fit more than one format (45), else null. */
  dateFormats: { options: DateFormatOption[]; chosen: string | null } | null
  /** The markers of the one Amount column (46), or null with Debit and Credit columns. */
  amount: AmountMarkers | null
  /** The first thing still missing, repeated above the buttons; null when Next can be pressed. */
  problem: string | null
}

export interface PreviewRow {
  rowIndex: number
  description: string
  date: string
  /** "−₹180.00", "+₹42,000.00". */
  amount: string
  credit: boolean
}

export type PreviewResult =
  { ok: true; count: number; rows: PreviewRow[]; warnings: string[] } | { ok: false; lead: string | null; text: string }

/** The preview and name step (47, 48). */
export interface SaveStepModel {
  result: PreviewResult
  name: string
  bank: string
  /** Why Save is disabled when the template reads the file: the name or bank is blank. */
  problem: string | null
  canSave: boolean
}

const ROWS_SHOWN = 20
const ROWS_UNDER_HEADER = 6
const ROWS_PREVIEWED = 5
// The grid draws each column between 92 and 150 dp wide (40, 41), about 7 dp a character at 12 dp, padded 10 a side
const MIN_COLUMN_WIDTH = 92
const MAX_COLUMN_WIDTH = 150
const CHARACTER_WIDTH = 7
const CELL_PADDING = 20

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function columnWidth(texts: string[]): number {
  const longest = Math.max(0, ...texts.map((text) => text.length))
  return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, longest * CHARACTER_WIDTH + CELL_PADDING))
}

export function headerStepModel(state: TemplateBuilderState): HeaderStepModel {
  const scanned = state.rows.slice(0, HEADER_SCAN_LIMIT).map((row) => Array.from(row ?? [], cellText))
  const columnCount = Math.max(0, ...scanned.map((row) => row.length))
  const rows = scanned.map((row) => Array.from({ length: columnCount }, (_, index) => row[index] ?? ''))
  const candidates = findHeaderRowCandidates(state.rows).map((candidate) => candidate.rowIndex)
  const lowest = Math.max(state.headerRowIndex ?? 0, ...candidates)
  return {
    rows,
    columnWidths: Array.from({ length: columnCount }, (_, index) => columnWidth(rows.map((row) => row[index]))),
    candidates,
    selectedRow: state.headerRowIndex,
    initialRows: Math.min(rows.length, Math.max(ROWS_SHOWN, lowest + ROWS_UNDER_HEADER)),
  }
}

/** The number of columns that have a header: "6 columns". */
export function headerColumnCount(rows: string[][]): number {
  return Math.max(0, ...rows.map((row) => row.filter(Boolean).length))
}

function headerOf(state: TemplateBuilderState, columnIndex: number | undefined): string {
  if (columnIndex === undefined || state.headerRowIndex === null) return ''
  return cellText(state.rows[state.headerRowIndex]?.[columnIndex])
}

function checklist(state: TemplateBuilderState, inference: DateFormatInference | null): ChecklistItem[] {
  const { roles } = state
  const header = (columnIndex: number | undefined) => headerOf(state, columnIndex)

  let date: Omit<ChecklistItem, 'key' | 'label'> = { detail: 'mark a column', done: false }
  if (roles.date !== undefined) {
    if (inference?.kind === 'unknown') date = { detail: `${header(roles.date)} · not dates Rose reads`, done: false }
    else if (inference?.kind === 'ambiguous' && resolvedDateFormat(state, inference) === null) {
      date = { detail: `${header(roles.date)} · pick the format below`, done: false }
    } else date = { detail: header(roles.date), done: true }
  }

  let money: Omit<ChecklistItem, 'key' | 'label'>
  if (roles.amount !== undefined) {
    money = { detail: `${header(roles.amount)} · ends with ${crMarkerOf(state)}`, done: true }
  } else if (roles.debit !== undefined && roles.credit !== undefined) {
    money = { detail: `${header(roles.debit)} · ${header(roles.credit)}`, done: true }
  } else if (roles.debit !== undefined) money = { detail: 'mark Credit, or one Amount', done: false }
  else if (roles.credit !== undefined) money = { detail: 'mark Debit, or one Amount', done: false }
  else money = { detail: 'mark Debit and Credit, or one Amount', done: false }

  return [
    { key: 'date', label: 'Date', ...date },
    {
      key: 'description',
      label: 'Description',
      ...(roles.narration !== undefined
        ? { detail: header(roles.narration), done: true }
        : { detail: 'mark a column', done: false }),
    },
    { key: 'money', label: 'Money in and out', ...money },
  ]
}

function crMarkerOf(state: TemplateBuilderState): string {
  return state.crMarker.trim() || DEFAULT_CR_MARKER
}

/** "Day first" when the day comes before the month in the format, else "Month first". */
function orderLabel(format: string): string {
  return format.indexOf('d') < format.indexOf('M') ? 'Day first' : 'Month first'
}

/** The first sample both formats read, preferring one they read as different days. */
function sampleFor(formats: readonly string[], values: string[]): string | null {
  const readable = values.map((value) => value.trim()).filter((value) => formats.every((f) => parseDateText(value, f)))
  return readable.find((value) => new Set(formats.map((f) => parseDateText(value, f))).size > 1) ?? readable[0] ?? null
}

function longDate(calendarDate: string): string {
  const date = localDateFromCalendarDate(calendarDate)
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

function dateFormatOptions(formats: readonly string[], values: string[]): DateFormatOption[] {
  const sample = sampleFor(formats, values)
  return formats.map((format) => {
    const date = sample ? parseDateText(sample, format) : null
    return {
      value: format,
      label: sample ? `${orderLabel(format)} · ${sample}` : `${orderLabel(format)} · ${format}`,
      detail: date ? `is ${longDate(date)}` : format,
    }
  })
}

function roleOf(state: TemplateBuilderState, columnIndex: number): StatementColumnRole | null {
  const entry = (Object.entries(state.roles) as [StatementColumnRole, number][]).find(([, i]) => i === columnIndex)
  return entry?.[0] ?? null
}

export function columnsStepModel(state: TemplateBuilderState): ColumnsStepModel {
  const { rows, headerRowIndex, roles } = state
  const inference = dateFormatInference(state)
  const headerRow = headerRowIndex === null ? [] : Array.from(rows[headerRowIndex] ?? [])
  const columns = headerRow.flatMap((cell, columnIndex): BuilderColumn[] => {
    const header = cellText(cell)
    if (!header || headerRowIndex === null) return []
    const role = roleOf(state, columnIndex)
    return [
      {
        columnIndex,
        header,
        samples: columnSamples(rows, headerRowIndex, columnIndex),
        role,
        detected: role !== null && state.detected[role] === columnIndex,
      },
    ]
  })

  let dateFormats: ColumnsStepModel['dateFormats'] = null
  if (inference?.kind === 'ambiguous' && roles.date !== undefined && headerRowIndex !== null) {
    const values = columnValues(rows, headerRowIndex, roles.date).filter((v): v is string => typeof v === 'string')
    dateFormats = {
      options: dateFormatOptions(inference.formats, values),
      chosen: resolvedDateFormat(state, inference),
    }
  }

  const amount =
    roles.amount === undefined
      ? null
      : {
          columnIndex: roles.amount,
          crMarker: state.crMarker,
          drMarker: state.drMarker,
          hint: `Rows ending “${crMarkerOf(state)}” count as money in; everything else as money out.`,
        }

  return {
    checklist: checklist(state, inference),
    columns,
    dateFormats,
    amount,
    problem: columnStepProblems(state, inference)[0] ?? null,
  }
}

/** The parse warnings, one line per kind, in words for the user. */
function warningLines(warnings: StatementWarning[]): string[] {
  const count = (code: StatementWarning['code']) => warnings.filter((warning) => warning.code === code).length
  const lines: string[] = []
  const unreadable = count('unreadable-amount')
  if (unreadable > 0) {
    lines.push(
      `${unreadable} ${unreadable === 1 ? 'row has an amount' : 'rows have amounts'} Rose can’t read; ${unreadable === 1 ? 'it is' : 'they are'} skipped. Check how credits and debits end.`
    )
  }
  const ambiguous = count('ambiguous-amount')
  if (ambiguous > 0) {
    lines.push(`${ambiguous} ${ambiguous === 1 ? 'row has' : 'rows have'} both a debit and a credit; skipped.`)
  }
  if (count('rows-after-footer') > 0) {
    lines.push('Rows that look like transactions come after the end of the table; they are not read.')
  }
  return lines
}

/** "−₹180.00" for money out, "+₹42,000.00" for money in. */
export function signedAmount(amount: number, credit: boolean): string {
  return `${credit ? '+' : '−'}${formatCurrency(amount, true)}`
}

export function saveStepModel(state: TemplateBuilderState, dryRun: TemplateDryRun): SaveStepModel {
  const result: PreviewResult = dryRun.ok
    ? {
        ok: true,
        count: dryRun.rows.length,
        rows: dryRun.rows.slice(0, ROWS_PREVIEWED).map((row) => ({
          rowIndex: row.rowIndex,
          description: row.narration || 'No description',
          date: formatDayMonthYear(localDateFromCalendarDate(row.date)),
          amount: signedAmount(row.amount, row.type === 'credit'),
          credit: row.type === 'credit',
        })),
        warnings: warningLines(dryRun.warnings),
      }
    : { ok: false, lead: dryRun.lead, text: dryRun.problems.join(' ') }

  const missing = [!state.name.trim() && 'name', !state.bank.trim() && 'bank'].filter(Boolean)
  const problem = !dryRun.ok
    ? null
    : missing.length === 2
      ? 'Name the template and its bank.'
      : missing[0] === 'name'
        ? 'Name the template.'
        : missing[0] === 'bank'
          ? 'Say which bank it is for.'
          : null
  return { result, name: state.name, bank: state.bank, problem, canSave: dryRun.ok && problem === null }
}
