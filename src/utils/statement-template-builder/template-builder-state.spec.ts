import { defaultTemplates } from '@/utils/statement/default-templates'
import { hdfcSavingsRows, iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type { StatementCell, StatementTemplate } from '@/utils/statement/types'
import { dryRunTemplate, savableTemplate } from './dry-run-template'
import { knownHeadings } from './known-headings'
import {
  columnStepProblems,
  dateFormatInference,
  initTemplateBuilder,
  resolvedDateFormat,
  templateBuilderReducer,
  type TemplateBuilderAction,
  type TemplateBuilderState,
} from './template-builder-state'

// Synthetic statements only (see statement-fixtures.ts).

function defaultTemplate(id: string): StatementTemplate {
  const found = defaultTemplates.find((entry) => entry.id === id)
  if (!found) throw new Error(`no default template ${id}`)
  return found
}

function headerIndex(rows: StatementCell[][], firstCell: string): number {
  return rows.findIndex((row) => row[0] === firstCell || row[1] === firstCell)
}

function run(state: TemplateBuilderState, ...actions: TemplateBuilderAction[]): TemplateBuilderState {
  return actions.reduce(templateBuilderReducer, state)
}

function expectedRows(rows: StatementCell[][], template: StatementTemplate) {
  const parsed = parseStatementRows(rows, template)
  if (!parsed.ok) throw new Error('fixture should parse with its default template')
  return parsed.rows
}

describe('template builder', () => {
  describe('starting at the columns step', () => {
    it('opens at the columns step when the base template finds its header row', () => {
      const base = defaultTemplate('hdfc-savings')
      const state = initTemplateBuilder(hdfcSavingsRows, base, 'columns')
      expect(state.step).toBe('columns')
      expect(state.headerRowIndex).toBe(initTemplateBuilder(hdfcSavingsRows, base).headerRowIndex)
    })

    it('stays on the header step when the header row is not in the file', () => {
      expect(initTemplateBuilder(iciciCreditCardRows, defaultTemplate('hdfc-savings'), 'columns').step).toBe('header')
      expect(initTemplateBuilder(hdfcSavingsRows, null, 'columns').step).toBe('header')
    })
  })

  describe('a new template', () => {
    it('starts on the header step with nothing chosen', () => {
      const state = initTemplateBuilder(hdfcSavingsRows, null)
      expect(state).toMatchObject({ step: 'header', headerRowIndex: null, roles: {}, name: '', bank: '' })
    })

    it('suggests roles from the header row the user taps', () => {
      const state = run(initTemplateBuilder(hdfcSavingsRows, null), {
        type: 'choose-header-row',
        rowIndex: headerIndex(hdfcSavingsRows, 'Date'),
      })
      expect(state.roles).toEqual({ date: 0, narration: 1, ref: 2, debit: 4, credit: 5 })
    })

    it('asks how ambiguous dates are written, then reads the rows a default template reads', () => {
      let state = run(
        initTemplateBuilder(hdfcSavingsRows, null),
        { type: 'choose-header-row', rowIndex: headerIndex(hdfcSavingsRows, 'Date') },
        { type: 'go-to', step: 'columns' }
      )
      // Every day in the fixture is 12 or less
      const inference = dateFormatInference(state)
      expect(inference).toEqual({ kind: 'ambiguous', formats: ['dd/MM/yy', 'MM/dd/yy'] })
      expect(columnStepProblems(state, inference)).toEqual(['Pick how the dates are written.'])
      expect(run(state, { type: 'go-to', step: 'save' }).step).toBe('columns')

      state = run(state, { type: 'choose-date-format', format: 'dd/MM/yy' }, { type: 'go-to', step: 'save' })
      expect(state.step).toBe('save')
      expect(resolvedDateFormat(state, inference)).toBe('dd/MM/yy')

      const dryRun = dryRunTemplate(state)
      expect(dryRun.ok).toBe(true)
      if (!dryRun.ok) return
      expect(dryRun.rows).toEqual(expectedRows(hdfcSavingsRows, defaultTemplate('hdfc-savings')))
    })

    it('reads the credit and debit markers of a single amount column', () => {
      const state = run(initTemplateBuilder(iciciCreditCardRows, null), {
        type: 'choose-header-row',
        rowIndex: headerIndex(iciciCreditCardRows, 'Transaction Date'),
      })
      expect(state.roles).toEqual({ date: 1, narration: 2, amount: 3 })
      expect(state).toMatchObject({ crMarker: 'Cr.', drMarker: 'Dr.' })
      expect(dateFormatInference(state)).toEqual({ kind: 'format', format: 'dd-MM-yyyy' })

      const dryRun = dryRunTemplate(state)
      expect(dryRun.ok && dryRun.warnings).toEqual([])
      expect(dryRun.ok && dryRun.rows).toEqual(expectedRows(iciciCreditCardRows, defaultTemplate('icici-credit-card')))
    })

    it('saves only once the rows read and a name and bank are typed', () => {
      let state = run(
        initTemplateBuilder(iciciCreditCardRows, null),
        { type: 'choose-header-row', rowIndex: headerIndex(iciciCreditCardRows, 'Transaction Date') },
        { type: 'edit', field: 'name', value: '  Rewards card ' }
      )
      expect(savableTemplate(state, dryRunTemplate(state))).toBeNull()

      state = run(state, { type: 'edit', field: 'bank', value: 'Example Bank' })
      expect(savableTemplate(state, dryRunTemplate(state))).toEqual({
        id: 'new-template',
        name: 'Rewards card',
        bank: 'Example Bank',
        columns: [
          { role: 'date', header: 'Transaction Date', format: 'dd-MM-yyyy' },
          { role: 'narration', header: 'Details' },
          { role: 'amount', header: 'Amount (INR)', crMarker: 'Cr.', drMarker: 'Dr.' },
        ],
      })
    })

    it('reports a header row no transaction sits under', () => {
      const state = run(initTemplateBuilder(hdfcSavingsRows, null), {
        type: 'choose-header-row',
        rowIndex: headerIndex(hdfcSavingsRows, 'Opening Balance'),
      })
      expect(dryRunTemplate(state)).toEqual({
        ok: false,
        lead: null,
        problems: expect.arrayContaining([expect.stringContaining('date')]),
      })
    })
  })

  describe('assigning roles', () => {
    const start = run(initTemplateBuilder(hdfcSavingsRows, null), {
      type: 'choose-header-row',
      rowIndex: headerIndex(hdfcSavingsRows, 'Date'),
    })

    it('moves a role from the column that had it, and replaces the role of the column', () => {
      const state = run(start, { type: 'assign-role', columnIndex: 3, role: 'date' })
      expect(state.roles).toEqual({ date: 3, narration: 1, ref: 2, debit: 4, credit: 5 })
      expect(run(state, { type: 'assign-role', columnIndex: 3, role: 'ref' }).roles).toEqual({
        ref: 3,
        narration: 1,
        debit: 4,
        credit: 5,
      })
    })

    it('clears a column', () => {
      expect(run(start, { type: 'assign-role', columnIndex: 2, role: null }).roles).toEqual({
        date: 0,
        narration: 1,
        debit: 4,
        credit: 5,
      })
    })

    it('keeps one amount column apart from debit and credit columns', () => {
      const amount = run(start, { type: 'assign-role', columnIndex: 4, role: 'amount' })
      expect(amount.roles).toEqual({ date: 0, narration: 1, ref: 2, amount: 4 })
      expect(run(amount, { type: 'assign-role', columnIndex: 5, role: 'credit' }).roles).toEqual({
        date: 0,
        narration: 1,
        ref: 2,
        credit: 5,
      })
    })

    it('lists what is missing in words for the user', () => {
      const state = run(
        start,
        { type: 'assign-role', columnIndex: 0, role: null },
        { type: 'assign-role', columnIndex: 1, role: null },
        { type: 'assign-role', columnIndex: 4, role: null }
      )
      expect(columnStepProblems(state, dateFormatInference(state))).toEqual([
        'Mark the date column.',
        'Mark the description column.',
        'Mark the debit column, or one Amount column.',
      ])
    })

    it('needs the credit column with the debit column, as the checklist does', () => {
      const state = run(
        start,
        { type: 'choose-date-format', format: 'dd/MM/yy' },
        { type: 'assign-role', columnIndex: 5, role: null }
      )
      expect(columnStepProblems(state, dateFormatInference(state))).toEqual([
        'Mark the credit column, or one Amount column.',
      ])
      const none = run(state, { type: 'assign-role', columnIndex: 4, role: null })
      expect(columnStepProblems(none, dateFormatInference(none))).toEqual([
        'Mark the debit and credit columns, or one Amount column.',
      ])
    })

    it('remembers what the app marked, while the user changes the roles', () => {
      const state = run(start, { type: 'assign-role', columnIndex: 1, role: 'ref' })
      expect(state.detected).toEqual({ date: 0, narration: 1, ref: 2, debit: 4, credit: 5 })
      expect(state.roles).toEqual({ date: 0, ref: 1, debit: 4, credit: 5 })
    })

    it('keeps the marks when the chosen row is chosen again, and starts them again for another row', () => {
      const marked = run(start, { type: 'assign-role', columnIndex: 1, role: 'ref' })
      expect(run(marked, { type: 'choose-header-row', rowIndex: marked.headerRowIndex! }).roles).toEqual(marked.roles)
      expect(run(marked, { type: 'choose-header-row', rowIndex: 0 }).roles).not.toEqual(marked.roles)
    })

    it("says when the date column's values are not dates", () => {
      const state = run(start, { type: 'assign-role', columnIndex: 1, role: 'date' })
      const inference = dateFormatInference(state)
      expect(columnStepProblems(state, inference)).toContain("Rose can't read the dates in the date column.")
    })
  })

  it('needs a header row before the columns step', () => {
    const state = initTemplateBuilder(hdfcSavingsRows, null)
    expect(run(state, { type: 'go-to', step: 'columns' }).step).toBe('header')
  })

  describe('editing a template', () => {
    it("starts from the template's header row, columns, format, name and bank", () => {
      const template = defaultTemplate('hdfc-savings')
      const state = initTemplateBuilder(hdfcSavingsRows, template)
      expect(state).toMatchObject({
        headerRowIndex: headerIndex(hdfcSavingsRows, 'Date'),
        roles: { date: 0, narration: 1, ref: 2, debit: 4, credit: 5 },
        chosenDateFormat: 'dd/MM/yy',
        name: template.name,
        bank: template.bank,
      })

      const dryRun = dryRunTemplate(state)
      expect(dryRun.ok && dryRun.template).toEqual({
        id: template.id,
        name: template.name,
        bank: template.bank,
        columns: template.columns,
        meta: template.meta,
      })
    })

    it("keeps the template's markers for its amount column", () => {
      const template: StatementTemplate = {
        ...defaultTemplate('icici-credit-card'),
        columns: [
          { role: 'date', header: 'Transaction Date', format: 'dd-MM-yyyy' },
          { role: 'narration', header: 'Details' },
          { role: 'amount', header: 'Amount (INR)', crMarker: 'CR' },
        ],
      }
      expect(initTemplateBuilder(iciciCreditCardRows, template)).toMatchObject({ crMarker: 'CR', drMarker: '' })
    })

    it('waits for the user to pick a header row when the statement lacks the template headers', () => {
      const state = initTemplateBuilder(iciciCreditCardRows, defaultTemplate('hdfc-savings'))
      expect(state.headerRowIndex).toBeNull()
      // No HDFC header is in the row, so the roles are suggestions
      const chosen = run(state, {
        type: 'choose-header-row',
        rowIndex: headerIndex(iciciCreditCardRows, 'Transaction Date'),
      })
      expect(chosen.roles).toEqual({ date: 1, narration: 2, amount: 3 })
    })
  })

  describe('the headings the templates know (#286)', () => {
    // A made-up statement with two header rows the user can pick
    const rows: StatementCell[][] = [
      ['Sample Payee Bank'],
      ['Posted On', 'Payee', 'Paid out', 'Money in'],
      ['Date', 'Payee', 'Withdrawn', 'Money in', 'Balance'],
      ['14/05/2026', 'SAMPLE BAKERY', '180.00', '', '9,820.00'],
    ]
    const own: StatementTemplate = {
      id: '1',
      name: 'Payee savings',
      bank: 'Sample Payee Bank',
      columns: [
        { role: 'date', header: 'Posted On', format: 'dd/MM/yyyy' },
        { role: 'narration', header: 'Payee' },
        { role: 'debit', header: 'Paid out' },
        { role: 'credit', header: 'Money in' },
      ],
    }
    const known = knownHeadings([own], defaultTemplates)

    it('marks each header row the user picks with the known headings, as found by Rose', () => {
      const first = run(initTemplateBuilder(rows, null, 'header', known), { type: 'choose-header-row', rowIndex: 1 })
      expect(first.roles).toEqual({ date: 0, narration: 1, debit: 2, credit: 3 })
      expect(first.detected).toEqual(first.roles)

      const second = run(first, { type: 'choose-header-row', rowIndex: 2 })
      expect(second.roles).toEqual({ date: 0, narration: 1, credit: 3 })
      expect(second.detected).toEqual(second.roles)
    })

    it('lets the user change a mark from a known heading', () => {
      const state = run(
        initTemplateBuilder(rows, null, 'header', known),
        { type: 'choose-header-row', rowIndex: 2 },
        { type: 'assign-role', columnIndex: 2, role: 'debit' },
        { type: 'assign-role', columnIndex: 1, role: null }
      )
      expect(state.roles).toEqual({ date: 0, debit: 2, credit: 3 })
    })

    it('marks nothing from a template without known headings', () => {
      const state = run(initTemplateBuilder(rows, null), { type: 'choose-header-row', rowIndex: 1 })
      expect(state.roles).toEqual({})
    })

    it("reads the date format and the markers from the file's own values, never from another template", () => {
      const card: StatementTemplate = {
        id: '2',
        name: 'Card',
        bank: 'Sample Card Bank',
        columns: [
          { role: 'date', header: 'Posted On', format: 'MM-dd-yyyy' },
          { role: 'narration', header: 'Payee' },
          { role: 'amount', header: 'Value', crMarker: 'Credit', drMarker: 'Debit' },
        ],
      }
      const cardRows: StatementCell[][] = [
        ['Posted On', 'Payee', 'Value'],
        ['14/05/2026', 'SAMPLE BAKERY', '180.00 Dr'],
        ['16/05/2026', 'SAMPLE EMPLOYER', '42,000.00 Cr'],
      ]
      const state = run(initTemplateBuilder(cardRows, null, 'header', knownHeadings([card], [])), {
        type: 'choose-header-row',
        rowIndex: 0,
      })
      expect(state.roles).toEqual({ date: 0, narration: 1, amount: 2 })
      expect(state).toMatchObject({ chosenDateFormat: null, crMarker: 'Cr', drMarker: 'Dr' })
      expect(resolvedDateFormat(state, dateFormatInference(state))).toBe('dd/MM/yyyy')
    })

    it('starts an edited template from its own columns', () => {
      const template = defaultTemplate('hdfc-savings')
      const other: StatementTemplate = { ...own, columns: [{ role: 'ref', header: 'Narration' }] }
      const state = initTemplateBuilder(hdfcSavingsRows, template, 'header', knownHeadings([other], defaultTemplates))
      expect(state.roles).toEqual({ date: 0, narration: 1, ref: 2, debit: 4, credit: 5 })
    })
  })
})
