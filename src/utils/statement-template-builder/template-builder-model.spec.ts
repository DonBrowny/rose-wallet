import { hdfcSavingsRows, iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import type { StatementCell } from '@/utils/statement/types'
import { dryRunTemplate } from './dry-run-template'
import {
  columnsStepModel,
  headerColumnCount,
  headerStepModel,
  saveStepModel,
  signedAmount,
} from './template-builder-model'
import {
  initTemplateBuilder,
  templateBuilderReducer,
  type TemplateBuilderAction,
  type TemplateBuilderState,
} from './template-builder-state'

// Synthetic statements only (see statement-fixtures.ts).

function run(rows: StatementCell[][], ...actions: TemplateBuilderAction[]): TemplateBuilderState {
  return actions.reduce(templateBuilderReducer, initTemplateBuilder(rows, null))
}

const HDFC_HEADER: TemplateBuilderAction = {
  type: 'choose-header-row',
  rowIndex: hdfcSavingsRows.findIndex((row) => row[0] === 'Date'),
}
const ICICI_HEADER: TemplateBuilderAction = {
  type: 'choose-header-row',
  rowIndex: iciciCreditCardRows.findIndex((row) => row[1] === 'Transaction Date'),
}

describe('headerStepModel', () => {
  it('gives every row a cell per column, marks the header-like rows, and sizes the columns', () => {
    const model = headerStepModel(run(hdfcSavingsRows))
    const width = Math.max(...model.rows.map((row) => row.length))

    expect(model.rows.every((row) => row.length === width)).toBe(true)
    expect(model.candidates).toContain(HDFC_HEADER.type === 'choose-header-row' && HDFC_HEADER.rowIndex)
    expect(model.selectedRow).toBeNull()
    expect(model.columnWidths).toHaveLength(width)
    expect(model.columnWidths.every((w) => w >= 92 && w <= 150)).toBe(true)
    expect(model.initialRows).toBe(Math.min(model.rows.length, 20))
  })

  it('counts the columns that have a name', () => {
    expect(
      headerColumnCount([
        ['Bank', '', ''],
        ['Date', 'Details', 'Amount'],
      ])
    ).toBe(3)
  })
})

describe('columnsStepModel', () => {
  it('lists each named column with its samples, role and whether Rose marked it', () => {
    const model = columnsStepModel(run(iciciCreditCardRows, ICICI_HEADER))

    expect(model.columns.map(({ header, role, detected }) => ({ header, role, detected }))).toEqual([
      { header: 'Sr.No.', role: null, detected: false },
      { header: 'Transaction Date', role: 'date', detected: true },
      { header: 'Details', role: 'narration', detected: true },
      { header: 'Amount (INR)', role: 'amount', detected: true },
      { header: 'Reward Points', role: null, detected: false },
    ])
    expect(model.columns[0].samples.length).toBeGreaterThan(0)
  })

  it('stops calling a role detected once the user moves it', () => {
    const model = columnsStepModel(
      run(iciciCreditCardRows, ICICI_HEADER, { type: 'assign-role', columnIndex: 1, role: 'ref' })
    )
    expect(model.columns.find((column) => column.columnIndex === 1)).toMatchObject({ role: 'ref', detected: false })
  })

  it('ticks the checklist with the columns that do each item, and gives the markers of one amount column', () => {
    const model = columnsStepModel(run(iciciCreditCardRows, ICICI_HEADER))

    expect(model.checklist).toEqual([
      { key: 'date', label: 'Date', detail: 'Transaction Date', done: true },
      { key: 'description', label: 'Description', detail: 'Details', done: true },
      { key: 'money', label: 'Money in and out', detail: 'Amount (INR) · ends with Cr.', done: true },
    ])
    expect(model.amount).toEqual({
      columnIndex: 3,
      crMarker: 'Cr.',
      drMarker: 'Dr.',
      hint: 'Rows ending “Cr.” count as money in; everything else as money out.',
    })
    expect(model.dateFormats).toBeNull()
    expect(model.problem).toBeNull()
  })

  it('asks how ambiguous dates are written, with an example read each way, until answered', () => {
    const asked = columnsStepModel(run(hdfcSavingsRows, HDFC_HEADER))

    expect(asked.dateFormats).toEqual({
      options: [
        { value: 'dd/MM/yy', label: 'Day first · 02/04/24', detail: 'is 2 April 2024' },
        { value: 'MM/dd/yy', label: 'Month first · 02/04/24', detail: 'is 4 February 2024' },
      ],
      chosen: null,
    })
    expect(asked.checklist[0]).toEqual({
      key: 'date',
      label: 'Date',
      detail: 'Date · pick the format below',
      done: false,
    })
    expect(asked.problem).toBe('Pick how the dates are written.')

    const answered = columnsStepModel(
      run(hdfcSavingsRows, HDFC_HEADER, { type: 'choose-date-format', format: 'dd/MM/yy' })
    )
    expect(answered.dateFormats?.chosen).toBe('dd/MM/yy')
    expect(answered.checklist[0].done).toBe(true)
    expect(answered.problem).toBeNull()
    expect(answered.checklist[2]).toMatchObject({ detail: 'Withdrawal Amt. · Deposit Amt.', done: true })
  })

  it('says what money in and out still needs', () => {
    const state = run(hdfcSavingsRows, HDFC_HEADER, { type: 'choose-date-format', format: 'dd/MM/yy' })
    const credit = state.roles.credit!
    const debit = state.roles.debit!
    const noCredit = columnsStepModel(
      templateBuilderReducer(state, { type: 'assign-role', columnIndex: credit, role: null })
    )
    expect(noCredit.checklist[2]).toMatchObject({ detail: 'mark Credit, or one Amount', done: false })
    expect(noCredit.problem).toBe('Mark the credit column, or one Amount column.')

    const noDebit = columnsStepModel(
      templateBuilderReducer(state, { type: 'assign-role', columnIndex: debit, role: null })
    )
    expect(noDebit.checklist[2]).toMatchObject({ detail: 'mark Debit, or one Amount', done: false })
  })

  it('says when the date column holds no dates Rose reads', () => {
    const model = columnsStepModel(
      run(iciciCreditCardRows, ICICI_HEADER, { type: 'assign-role', columnIndex: 2, role: 'date' })
    )
    expect(model.checklist[0]).toMatchObject({ detail: 'Details · not dates Rose reads', done: false })
    expect(model.problem).toBe("Rose can't read the dates in the date column.")
  })
})

describe('saveStepModel', () => {
  const ready = run(
    iciciCreditCardRows,
    ICICI_HEADER,
    { type: 'go-to', step: 'columns' },
    { type: 'go-to', step: 'save' }
  )

  it('previews the first rows read, money in with a plus, and waits for a name and bank', () => {
    const model = saveStepModel(ready, dryRunTemplate(ready))

    expect(model.result).toMatchObject({ ok: true, count: 4, warnings: [] })
    if (!model.result.ok) return
    expect(model.result.rows[0]).toMatchObject({ description: 'SAMPLE ONLINE STORE MUMBAI IN', credit: false })
    expect(model.result.rows.find((row) => row.credit)?.amount).toBe('+₹5,000.00')
    expect(model).toMatchObject({ problem: 'Name the template and its bank.', canSave: false })

    const named = templateBuilderReducer(ready, { type: 'edit', field: 'name', value: 'Card' })
    expect(saveStepModel(named, dryRunTemplate(named))).toMatchObject({ problem: 'Say which bank it is for.' })
    const both = templateBuilderReducer(named, { type: 'edit', field: 'bank', value: 'Example Bank' })
    expect(saveStepModel(both, dryRunTemplate(both))).toMatchObject({ problem: null, canSave: true })
  })

  it('warns about amounts the markers do not read', () => {
    const state = templateBuilderReducer(ready, { type: 'edit', field: 'drMarker', value: '' })
    const model = saveStepModel(state, dryRunTemplate(state))
    expect(model.result.ok && model.result.warnings).toEqual([
      '1 row has an amount Rose can’t read; it is skipped. Check how credits and debits end.',
    ])
  })

  it('says why a template reads nothing, and never lets it be saved', () => {
    const rows = [
      ['Date', 'Details', 'Amount'],
      ['15-03-2024', 'SAMPLE STORE', '100.00 Dr.'],
      ['18-03-2024', 'SAMPLE REFUND', '50.00 Cr.'],
    ]
    const start = run(rows, { type: 'choose-header-row', rowIndex: 0 }, { type: 'go-to', step: 'columns' })
    const state = [
      { type: 'go-to', step: 'save' },
      { type: 'edit', field: 'crMarker', value: 'XX' },
      { type: 'edit', field: 'drMarker', value: '' },
      { type: 'edit', field: 'name', value: 'Card' },
      { type: 'edit', field: 'bank', value: 'Example Bank' },
    ].reduce((current, action) => templateBuilderReducer(current, action as TemplateBuilderAction), start)
    const model = saveStepModel(state, dryRunTemplate(state))

    expect(model.result).toEqual({
      ok: false,
      lead: 'Row 2: Rose can’t read the amount.',
      text: 'Check how credits and debits end, or go back and check the columns.',
    })
    expect(model).toMatchObject({ problem: null, canSave: false })
  })
})

describe('signedAmount', () => {
  it('writes money out with a minus sign and money in with a plus', () => {
    expect(signedAmount(180, false)).toBe('−₹180.00')
    expect(signedAmount(42000, true)).toBe('+₹42,000.00')
  })
})
