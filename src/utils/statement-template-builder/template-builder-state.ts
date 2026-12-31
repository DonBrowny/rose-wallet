import { findHeaderRow } from '@/utils/statement/find-header-row'
import { inferDateFormat, type DateFormatInference } from '@/utils/statement/infer-date-format'
import { normalizeLabel } from '@/utils/statement/normalize-label'
import { DEFAULT_CR_MARKER } from '@/utils/statement/split-amount'
import type {
  StatementCell,
  StatementColumnIndex,
  StatementColumnRole,
  StatementTemplate,
} from '@/utils/statement/types'
import { inferAmountMarkers } from './infer-amount-markers'
import { NO_KNOWN_HEADINGS, type KnownHeadings } from './known-headings'
import { suggestColumnRoles } from './suggest-column-roles'

export type TemplateBuilderStep = 'header' | 'columns' | 'save'

export interface TemplateBuilderState {
  /** The statement's first sheet. Never changed. */
  rows: StatementCell[][]
  /** The template being edited, or null for a new one. */
  base: StatementTemplate | null
  /** The headings the templates there are know, which mark each header row the user picks (#286). Never changed. */
  known: KnownHeadings
  step: TemplateBuilderStep
  headerRowIndex: number | null
  roles: StatementColumnIndex
  /** The roles the app marked when the header row was chosen: from the base template, or guessed from the labels. */
  detected: StatementColumnIndex
  /** The user's pick when the date samples fit two formats. */
  chosenDateFormat: string | null
  crMarker: string
  drMarker: string
  name: string
  bank: string
}

export type TemplateBuilderField = 'crMarker' | 'drMarker' | 'name' | 'bank'

export type TemplateBuilderAction =
  | { type: 'choose-header-row'; rowIndex: number }
  /** A null role clears the column. */
  | { type: 'assign-role'; columnIndex: number; role: StatementColumnRole | null }
  | { type: 'choose-date-format'; format: string }
  | { type: 'edit'; field: TemplateBuilderField; value: string }
  | { type: 'go-to'; step: TemplateBuilderStep }

/** The cells of a column below the header row. */
export function columnValues(rows: StatementCell[][], headerRowIndex: number, columnIndex: number): StatementCell[] {
  return rows.slice(headerRowIndex + 1).map((row) => row?.[columnIndex])
}

function headerRow(state: TemplateBuilderState): StatementCell[] {
  return state.headerRowIndex === null ? [] : Array.from(state.rows[state.headerRowIndex] ?? [])
}

/** The base template's columns found in the row by label, or suggestions from the known headings when none is. */
function rolesForRow(row: StatementCell[], base: StatementTemplate | null, known: KnownHeadings): StatementColumnIndex {
  const labels = row.map(normalizeLabel)
  const roles: StatementColumnIndex = {}
  for (const column of base?.columns ?? []) {
    const columnIndex = labels.indexOf(normalizeLabel(column.header))
    if (columnIndex >= 0) roles[column.role] = columnIndex
  }
  return Object.keys(roles).length > 0 ? roles : suggestColumnRoles(row, known)
}

/** Markers for the amount column: the base template's when it is the same column, else read from its values. */
function withAmountMarkers(state: TemplateBuilderState): TemplateBuilderState {
  if (state.roles.amount === undefined || state.headerRowIndex === null) return state
  const label = normalizeLabel(headerRow(state)[state.roles.amount])
  const baseColumn = state.base?.columns.find(
    (column) => column.role === 'amount' && normalizeLabel(column.header) === label
  )
  const markers = baseColumn ?? inferAmountMarkers(columnValues(state.rows, state.headerRowIndex, state.roles.amount))
  return { ...state, crMarker: markers.crMarker ?? DEFAULT_CR_MARKER, drMarker: markers.drMarker ?? '' }
}

function chooseHeaderRow(state: TemplateBuilderState, rowIndex: number): TemplateBuilderState {
  // The row already chosen keeps the marks; another row starts them again from its labels
  if (rowIndex === state.headerRowIndex) return state
  const row = Array.from(state.rows[rowIndex] ?? [])
  const roles = rolesForRow(row, state.base, state.known)
  return withAmountMarkers({ ...state, headerRowIndex: rowIndex, roles, detected: roles })
}

function assignRole(
  state: TemplateBuilderState,
  columnIndex: number,
  role: StatementColumnRole | null
): TemplateBuilderState {
  const roles: StatementColumnIndex = {}
  for (const [key, index] of Object.entries(state.roles) as [StatementColumnRole, number][]) {
    if (index !== columnIndex && key !== role) roles[key] = index
  }
  if (role === null) return { ...state, roles }

  roles[role] = columnIndex
  // One amount column, or debit and credit columns: never both
  if (role === 'amount') {
    delete roles.debit
    delete roles.credit
    return withAmountMarkers({ ...state, roles })
  }
  if (role === 'debit' || role === 'credit') delete roles.amount
  return { ...state, roles }
}

/**
 * The builder's first state. With `startAt: 'columns'` it opens at the columns step when the base template's
 * header row is in the file, to fix the template that could not read it; otherwise at the header row step.
 * `known` marks the columns of a row whose headings the templates there are know (`loadKnownHeadings()`).
 */
export function initTemplateBuilder(
  rows: StatementCell[][],
  base: StatementTemplate | null,
  startAt: 'header' | 'columns' = 'header',
  known: KnownHeadings = NO_KNOWN_HEADINGS
): TemplateBuilderState {
  const state: TemplateBuilderState = {
    rows,
    base,
    known,
    step: 'header',
    headerRowIndex: null,
    roles: {},
    detected: {},
    chosenDateFormat: base?.columns.find((column) => column.role === 'date')?.format ?? null,
    crMarker: DEFAULT_CR_MARKER,
    drMarker: '',
    name: base?.name ?? '',
    bank: base?.bank ?? '',
  }
  const match = base ? findHeaderRow(rows, base.columns) : null
  if (!match) return state
  const chosen = chooseHeaderRow(state, match.rowIndex)
  return startAt === 'columns' ? { ...chosen, step: 'columns' } : chosen
}

/** How the date column's values are written, or null with no date column. */
export function dateFormatInference(
  state: Pick<TemplateBuilderState, 'rows' | 'headerRowIndex' | 'roles'>
): DateFormatInference | null {
  if (state.roles.date === undefined || state.headerRowIndex === null) return null
  return inferDateFormat(columnValues(state.rows, state.headerRowIndex, state.roles.date))
}

/** The format to save: the inferred one, or the user's pick when the samples fit two. */
export function resolvedDateFormat(state: TemplateBuilderState, inference: DateFormatInference | null): string | null {
  if (!inference) return null
  if (inference.kind === 'format' || inference.kind === 'native') return inference.format
  if (inference.kind === 'ambiguous' && inference.formats.includes(state.chosenDateFormat ?? '')) {
    return state.chosenDateFormat
  }
  return null
}

/**
 * What still stops the user from leaving the columns step, in words for the user, in checklist order (DESIGN_SPEC
 * §6.2): the date, the description, and money in and out, done with Debit and Credit or with one Amount column.
 */
export function columnStepProblems(state: TemplateBuilderState, inference: DateFormatInference | null): string[] {
  const { roles } = state
  const problems: string[] = []
  if (roles.date === undefined) problems.push('Mark the date column.')
  if (inference?.kind === 'ambiguous' && resolvedDateFormat(state, inference) === null) {
    problems.push('Pick how the dates are written.')
  }
  if (inference?.kind === 'unknown') problems.push("Rose can't read the dates in the date column.")
  if (roles.narration === undefined) problems.push('Mark the description column.')
  if (roles.amount === undefined && (roles.debit === undefined || roles.credit === undefined)) {
    if (roles.debit !== undefined) problems.push('Mark the credit column, or one Amount column.')
    else if (roles.credit !== undefined) problems.push('Mark the debit column, or one Amount column.')
    else problems.push('Mark the debit and credit columns, or one Amount column.')
  }
  return problems
}

export function templateBuilderReducer(
  state: TemplateBuilderState,
  action: TemplateBuilderAction
): TemplateBuilderState {
  switch (action.type) {
    case 'choose-header-row':
      return chooseHeaderRow(state, action.rowIndex)
    case 'assign-role':
      return assignRole(state, action.columnIndex, action.role)
    case 'choose-date-format':
      return { ...state, chosenDateFormat: action.format }
    case 'edit':
      return { ...state, [action.field]: action.value }
    case 'go-to': {
      if (action.step === 'columns' && state.headerRowIndex === null) return state
      if (action.step === 'save' && columnStepProblems(state, dateFormatInference(state)).length > 0) return state
      return { ...state, step: action.step }
    }
  }
}
