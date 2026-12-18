import { useStatementImportStore } from '@/hooks/use-statement-import-store'
import type { StatementImportPlan, StatementImportReport } from '@/services/statement-import/import-statement'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render } from '@testing-library/react-native'
import { router } from 'expo-router'
import React from 'react'
import { iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import { ImportStatementScreen } from './import-statement-screen'

let mockParams: { template?: string } = {}
const mockScreenOptions = jest.fn()
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Stack: {
    Screen: ({ options }: { options: unknown }) => {
      mockScreenOptions(options)
      return null
    },
  },
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('rose-sms-reader', () => ({ officeSpinHash: jest.fn() }))
jest.mock('@/hooks/use-categories', () => ({ useGetFavoriteCategories: () => ({ data: [] }) }))

// Synthetic statement: made-up names and amounts.
const PLAN = {
  input: {
    template: { id: 'example-savings', name: 'Example Savings', bank: 'Example Bank' },
    fileName: 'statement.xls',
    rows: [
      { rowIndex: 4, date: '2026-03-31', narration: 'B', ref: '', amount: 20, type: 'debit' },
      { rowIndex: 3, date: '2026-03-02', narration: 'A', ref: '', amount: 10, type: 'debit' },
    ],
  },
  account: '4321',
  bank: 'Example Bank',
  summary: {
    rowCount: 2,
    inserts: 1,
    duplicates: { ref: 1, strong: 0, weak: 0, possible: 0 },
    toReview: 0,
    warnings: 0,
    newMerchants: 1,
  },
  rows: [],
} as unknown as StatementImportPlan

const REPORT = { rowCount: 2, inserted: 1, separated: 0 } as StatementImportReport

async function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ImportStatementScreen />
    </QueryClientProvider>
  )
  return { ...utils, invalidate }
}

describe('ImportStatementScreen', () => {
  const actions = {
    pickFile: jest.fn().mockResolvedValue(undefined),
    continueFromSummary: jest.fn().mockResolvedValue('committed'),
    commit: jest.fn().mockResolvedValue('committed'),
    finishMerchantReview: jest.fn(),
    categorize: jest.fn().mockResolvedValue(undefined),
    saveTemplate: jest.fn().mockResolvedValue('importing'),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockParams = {}
    useStatementImportStore.getState().reset()
    useStatementImportStore.setState(actions)
  })

  it('picks a file, from the Excel and CSV types or from all files', async () => {
    const { getByText } = await renderScreen()

    await fireEvent.press(getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenCalledWith({ template: undefined })
    await fireEvent.press(getByText(/Browse all files/))
    expect(actions.pickFile).toHaveBeenCalledWith({ anyType: true, template: undefined })
    await fireEvent.press(getByText('Past imports'))
    expect(router.push).toHaveBeenCalledWith('/(shared)/statement-imports')
    await fireEvent.press(getByText('Statement templates'))
    expect(router.replace).toHaveBeenCalledWith('/(shared)/statement-templates')
    expect(mockScreenOptions).not.toHaveBeenCalled()
  })

  it('picks a file to build a template from, or to edit one', async () => {
    mockParams = { template: 'new' }
    const { getByText, queryByText, rerender } = await renderScreen()

    expect(mockScreenOptions).toHaveBeenLastCalledWith({ headerTitle: 'New Template' })
    expect(queryByText('Past imports')).toBeNull()
    await fireEvent.press(getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenLastCalledWith({ template: { templateId: null } })

    mockParams = { template: 'hdfc-savings' }
    await rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ImportStatementScreen />
      </QueryClientProvider>
    )
    expect(mockScreenOptions).toHaveBeenLastCalledWith({ headerTitle: 'Edit Template' })
    await fireEvent.press(getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenLastCalledWith({ template: { templateId: 'hdfc-savings' } })
  })

  it('builds a template when no template fits, then imports with it', async () => {
    useStatementImportStore.setState({
      step: { kind: 'build-template' },
      sheetRows: iciciCreditCardRows,
      templateTarget: { base: null, rowId: null },
    })
    const { getByText, getByTestId, getByPlaceholderText, invalidate } = await renderScreen()

    expect(getByText(/doesn't know this statement's layout yet/)).toBeTruthy()
    await fireEvent.press(getByTestId('statement-row-3'))
    await fireEvent.press(getByText('Next'))
    await fireEvent.press(getByText('Next'))
    await fireEvent.changeText(getByPlaceholderText('e.g. Savings account'), 'Rewards card')
    await fireEvent.changeText(getByPlaceholderText('e.g. Example Bank'), 'Example Bank')
    await act(async () => await fireEvent.press(getByText('Save and import')))

    expect(actions.saveTemplate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rewards card' }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statement-templates'] })
    expect(router.back).not.toHaveBeenCalled()
  })

  it('goes back to the templates once a template built from the list is saved', async () => {
    mockParams = { template: 'new' }
    actions.saveTemplate.mockResolvedValueOnce('saved')
    useStatementImportStore.setState({
      step: { kind: 'build-template' },
      sheetRows: iciciCreditCardRows,
      templateTarget: { base: null, rowId: null },
    })
    const { getByText, getByTestId, getByPlaceholderText } = await renderScreen()

    await fireEvent.press(getByTestId('statement-row-3'))
    await fireEvent.press(getByText('Next'))
    await fireEvent.press(getByText('Next'))
    await fireEvent.changeText(getByPlaceholderText('e.g. Savings account'), 'Rewards card')
    await fireEvent.changeText(getByPlaceholderText('e.g. Example Bank'), 'Example Bank')
    await act(async () => await fireEvent.press(getByText('Save template')))

    expect(router.back).toHaveBeenCalled()
  })

  it('cancels building a template by picking another file, or by leaving when editing', async () => {
    useStatementImportStore.setState({
      step: { kind: 'build-template' },
      sheetRows: iciciCreditCardRows,
      templateTarget: { base: null, rowId: null },
    })
    const { getByText, unmount } = await renderScreen()
    await fireEvent.press(getByText('Choose another file'))
    expect(actions.pickFile).toHaveBeenCalledWith({ template: undefined })
    await unmount()

    mockParams = { template: 'new' }
    useStatementImportStore.setState({
      ...actions,
      step: { kind: 'build-template' },
      sheetRows: iciciCreditCardRows,
      templateTarget: { base: null, rowId: null },
    })
    const second = await renderScreen()
    await fireEvent.press(second.getByText('Cancel'))
    expect(router.back).toHaveBeenCalled()
  })

  it('shows why the last file was not used', async () => {
    useStatementImportStore.setState({ step: { kind: 'pick', notice: 'notes.pdf is not an Excel or CSV file.' } })

    const { getByText } = await renderScreen()

    expect(getByText('notes.pdf is not an Excel or CSV file.')).toBeTruthy()
  })

  it('shows the reading state', async () => {
    useStatementImportStore.setState({
      step: { kind: 'reading' },
      file: { uri: 'content://x', name: 'statement.xls' },
    })

    const { getByText } = await renderScreen()

    expect(getByText('Reading statement')).toBeTruthy()
    expect(getByText('Opening statement.xls...')).toBeTruthy()
  })

  it('summarizes the plan, imports, and refreshes the expense lists', async () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { getByText, getByTestId, invalidate } = await renderScreen()

    expect(getByText('2 Mar – 31 Mar 2026')).toBeTruthy()
    expect(getByTestId('count-new')).toHaveTextContent('1')
    expect(getByTestId('count-existing')).toHaveTextContent('1')

    await act(async () => await fireEvent.press(getByText('Import')))

    expect(actions.continueFromSummary).toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statement-imports'] })
  })

  it('does not refresh when the import was not written', async () => {
    actions.continueFromSummary.mockResolvedValueOnce('stale')
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { getByText, invalidate } = await renderScreen()

    await act(async () => await fireEvent.press(getByText('Import')))

    expect(invalidate).not.toHaveBeenCalled()
  })

  it('lists the new merchants and finishes the review', async () => {
    useStatementImportStore.setState({
      step: { kind: 'merchants' },
      merchants: [
        {
          merchantId: 4,
          name: 'Sunrise Dairy',
          importedName: 'Sunrise Dairy',
          transactionCount: 2,
          total: 200,
          categoryName: null,
          suggestions: [],
          mergedInto: null,
        },
      ],
    })
    const { getByText, invalidate } = await renderScreen()

    await act(async () => await fireEvent.press(getByText('Food')))
    expect(actions.categorize).toHaveBeenCalledWith(0, 'Food')
    expect(invalidate).toHaveBeenCalled()

    await fireEvent.press(getByText('Done'))
    expect(actions.finishMerchantReview).toHaveBeenCalled()
  })

  it('links to the last month of the statement when done', async () => {
    useStatementImportStore.setState({ step: { kind: 'done' }, plan: PLAN, report: REPORT })
    const { getByText } = await renderScreen()

    await fireEvent.press(getByText('See March 2026'))

    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(shared)/expense-history',
      params: { year: '2026', month: '2' },
    })
  })

  it('explains a file it cannot open, and offers another pick', async () => {
    useStatementImportStore.setState({ step: { kind: 'unsupported-encryption' } })
    const { getByText } = await renderScreen()

    await fireEvent.press(getByText('Choose another file'))

    expect(actions.pickFile).toHaveBeenCalled()
  })

  it('forgets the import when the screen closes', async () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { unmount } = await renderScreen()

    await unmount()

    expect(useStatementImportStore.getState()).toMatchObject({ step: { kind: 'pick', notice: null }, plan: null })
  })
})
