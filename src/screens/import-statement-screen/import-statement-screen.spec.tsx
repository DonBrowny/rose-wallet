import { useStatementImportStore } from '@/hooks/use-statement-import-store'
import type { StatementImportPlan, StatementImportReport } from '@/services/statement-import/import-statement'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render } from '@testing-library/react-native'
import { router } from 'expo-router'
import React from 'react'
import { ImportStatementScreen } from './import-statement-screen'

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }))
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

function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
  const utils = render(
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
  }

  beforeEach(() => {
    jest.clearAllMocks()
    useStatementImportStore.getState().reset()
    useStatementImportStore.setState(actions)
  })

  it('picks a file, from the Excel and CSV types or from all files', () => {
    const { getByText } = renderScreen()

    fireEvent.press(getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenCalledWith()
    fireEvent.press(getByText(/Browse all files/))
    expect(actions.pickFile).toHaveBeenCalledWith({ anyType: true })
    fireEvent.press(getByText('Past imports'))
    expect(router.push).toHaveBeenCalledWith('/(shared)/statement-imports')
  })

  it('shows why the last file was not used', () => {
    useStatementImportStore.setState({ step: { kind: 'pick', notice: 'notes.pdf is not an Excel or CSV file.' } })

    const { getByText } = renderScreen()

    expect(getByText('notes.pdf is not an Excel or CSV file.')).toBeTruthy()
  })

  it('shows the reading state', () => {
    useStatementImportStore.setState({
      step: { kind: 'reading' },
      file: { uri: 'content://x', name: 'statement.xls' },
    })

    const { getByText } = renderScreen()

    expect(getByText('Reading statement')).toBeTruthy()
    expect(getByText('Opening statement.xls...')).toBeTruthy()
  })

  it('summarizes the plan, imports, and refreshes the expense lists', async () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { getByText, getByTestId, invalidate } = renderScreen()

    expect(getByText('2 Mar – 31 Mar 2026')).toBeTruthy()
    expect(getByTestId('count-new')).toHaveTextContent('1')
    expect(getByTestId('count-existing')).toHaveTextContent('1')

    await act(async () => fireEvent.press(getByText('Import')))

    expect(actions.continueFromSummary).toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statement-imports'] })
  })

  it('does not refresh when the import was not written', async () => {
    actions.continueFromSummary.mockResolvedValueOnce('stale')
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { getByText, invalidate } = renderScreen()

    await act(async () => fireEvent.press(getByText('Import')))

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
    const { getByText, invalidate } = renderScreen()

    await act(async () => fireEvent.press(getByText('Food')))
    expect(actions.categorize).toHaveBeenCalledWith(0, 'Food')
    expect(invalidate).toHaveBeenCalled()

    fireEvent.press(getByText('Done'))
    expect(actions.finishMerchantReview).toHaveBeenCalled()
  })

  it('links to the last month of the statement when done', () => {
    useStatementImportStore.setState({ step: { kind: 'done' }, plan: PLAN, report: REPORT })
    const { getByText } = renderScreen()

    fireEvent.press(getByText('See March 2026'))

    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(shared)/expense-history',
      params: { year: '2026', month: '2' },
    })
  })

  it('explains a file it cannot open, and offers another pick', () => {
    useStatementImportStore.setState({ step: { kind: 'unsupported-encryption' } })
    const { getByText } = renderScreen()

    fireEvent.press(getByText('Choose another file'))

    expect(actions.pickFile).toHaveBeenCalled()
  })

  it('forgets the import when the screen closes', () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { unmount } = renderScreen()

    unmount()

    expect(useStatementImportStore.getState()).toMatchObject({ step: { kind: 'pick', notice: null }, plan: null })
  })
})
