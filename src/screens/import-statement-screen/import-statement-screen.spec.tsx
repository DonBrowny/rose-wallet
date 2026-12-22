import { useStatementImportStore } from '@/hooks/use-statement-import-store'
import type { StatementImportPlan, StatementImportReport } from '@/services/statement-import/import-statement'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import React from 'react'
import { BackHandler } from 'react-native'
import { defaultTemplates } from '@/utils/statement/default-templates'
import { iciciCreditCardRows } from '@/utils/statement/fixtures/statement-fixtures'
import type { StatementTemplate } from '@/utils/statement/types'
import { initTemplateBuilder } from '@/utils/statement-template-builder/template-builder-state'
import { ImportStatementScreen } from './import-statement-screen'

let mockParams: { template?: string } = {}
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('rose-sms-reader', () => ({ officeSpinHash: jest.fn() }))
jest.mock('@/hooks/use-entry-categories', () => ({
  useEntryCategories: () => [
    { id: 1, name: 'Food & dining', look: { kind: 'letter', letter: 'F', slot: 0 } },
    { id: 2, name: 'Transport', look: { kind: 'letter', letter: 'T', slot: 2 } },
    { id: 3, name: 'Groceries', look: { kind: 'letter', letter: 'G', slot: 1 } },
    { id: 4, name: 'Bills', look: { kind: 'letter', letter: 'B', slot: 3 } },
    { id: 5, name: 'Health', look: { kind: 'letter', letter: 'H', slot: 5 } },
  ],
}))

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

const MERCHANT = {
  merchantId: 4,
  name: 'Sunrise Dairy',
  importedName: 'Sunrise Dairy',
  transactionCount: 2,
  total: 200,
  categoryName: null,
  suggestions: [{ merchantId: 9, name: 'Sunrise Dairy Pvt' }],
  mergedInto: null,
}

const PAIR = {
  position: 1,
  existingId: 7,
  statement: {
    occurredAt: new Date(2026, 2, 5),
    amount: 450.5,
    type: 'debit',
    merchant: 'Riverside',
    source: 'statement',
    narration: 'x',
  },
  existing: { occurredAt: new Date(2026, 2, 4), amount: 450.5, type: 'debit', merchant: 'Caf', source: 'sms' },
} as const

let backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = []

/** Android Back: true when the screen handled it, false when it is left to the navigator. */
async function pressAndroidBack(): Promise<boolean> {
  let handled = false
  await act(() => {
    handled = [...backListeners].reverse().some((listener) => listener({ type: 'hardwareBackPress', timeStamp: 0 }))
  })
  return handled
}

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
    merge: jest.fn().mockResolvedValue(undefined),
    saveTemplate: jest.fn().mockResolvedValue('importing'),
    submitPassword: jest.fn().mockResolvedValue(undefined),
    chooseTemplate: jest.fn().mockResolvedValue(undefined),
    buildNewTemplate: jest.fn().mockResolvedValue(undefined),
    editFailedTemplate: jest.fn().mockResolvedValue(undefined),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockParams = {}
    backListeners = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
      backListeners.push(listener)
      return { remove: () => (backListeners = backListeners.filter((other) => other !== listener)) }
    })
    useStatementImportStore.getState().reset()
    useStatementImportStore.setState(actions)
  })

  it('picks a file, from the Excel and CSV types or from all files', async () => {
    await renderScreen()

    expect(screen.getByText('Import a statement')).toBeTruthy()
    await fireEvent.press(screen.getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenCalledWith({ template: undefined })
    await fireEvent.press(screen.getByText(/Browse all files/))
    expect(actions.pickFile).toHaveBeenCalledWith({ anyType: true, template: undefined })
    await fireEvent.press(screen.getByText('Past imports'))
    expect(router.push).toHaveBeenCalledWith('/(shared)/statement-imports')
    await fireEvent.press(screen.getByText('Statement templates'))
    expect(router.replace).toHaveBeenCalledWith('/(shared)/statement-templates')
  })

  it('picks a file to build a template from, or to edit one', async () => {
    mockParams = { template: 'new' }
    const { rerender } = await renderScreen()

    expect(screen.getByText('New template')).toBeTruthy()
    expect(screen.queryByText('Past imports')).toBeNull()
    await fireEvent.press(screen.getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenLastCalledWith({ template: { templateId: null } })

    mockParams = { template: 'hdfc-savings' }
    await rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ImportStatementScreen />
      </QueryClientProvider>
    )
    expect(screen.getByText('Edit template')).toBeTruthy()
    await fireEvent.press(screen.getByText('Choose file'))
    expect(actions.pickFile).toHaveBeenLastCalledWith({ template: { templateId: 'hdfc-savings' } })
  })

  function buildFrom(base: StatementTemplate | null = null, startAt?: 'columns') {
    useStatementImportStore.setState({
      step: startAt ? { kind: 'build-template', startAt } : { kind: 'build-template' },
      sheetRows: iciciCreditCardRows,
      templateTarget: { base, rowId: null },
      builder: initTemplateBuilder(iciciCreditCardRows, base, startAt),
    })
  }

  async function nameAndSave(saveLabel: string) {
    await fireEvent.changeText(screen.getByTestId('builder-name'), 'Rewards card')
    await fireEvent.changeText(screen.getByTestId('builder-bank'), 'Example Bank')
    await act(async () => await fireEvent.press(screen.getByText(saveLabel)))
  }

  it('builds a template when no template fits, then imports with it', async () => {
    buildFrom()
    const { invalidate } = await renderScreen()

    expect(screen.getByText(/doesn’t know this bank’s layout yet/)).toBeTruthy()
    expect(screen.getByLabelText('Step 1 of 3 · Header row')).toBeTruthy()
    expect(screen.getByTestId('builder-next').props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByText('Credits end with')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByText('Rose read 4 transactions')).toBeTruthy()
    expect(screen.getByText('Name the template and its bank.')).toBeTruthy()
    await nameAndSave('Save and import')

    expect(actions.saveTemplate).toHaveBeenCalledWith({
      id: 'new-template',
      name: 'Rewards card',
      bank: 'Example Bank',
      columns: [
        { role: 'date', header: 'Transaction Date', format: 'dd-MM-yyyy' },
        { role: 'narration', header: 'Details' },
        { role: 'amount', header: 'Amount (INR)', crMarker: 'Cr.', drMarker: 'Dr.' },
      ],
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statement-templates'] })
    expect(router.back).not.toHaveBeenCalled()
  })

  it('moves a role from one column to another with the role sheet, and the checklist follows', async () => {
    buildFrom()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByTestId('builder-needs-description').props.accessibilityLabel).toBe('Description, done, Details')

    // Description is on Details (column 2); choose it for Transaction Date (column 1)
    await fireEvent.press(screen.getByTestId('builder-column-1-role'))
    await fireEvent.press(screen.getByRole('radio', { name: /^Description, Now on Details/ }))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-done'))

    expect(screen.getByRole('button', { name: 'Transaction Date: Description. Change' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Details: not used. Change' })).toBeTruthy()
    expect(screen.getByTestId('builder-needs-description').props.accessibilityLabel).toBe(
      'Description, done, Transaction Date'
    )
    expect(screen.getByTestId('builder-needs-date').props.accessibilityLabel).toBe('Date, not done, mark a column')
    expect(screen.getByText('Mark the date column.')).toBeTruthy()
    expect(screen.getByTestId('builder-next').props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('steps back through the builder with Back and Android Back, keeping the marks', async () => {
    buildFrom()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    // A mark Rose didn't make: Sr.No. as the reference
    await fireEvent.press(screen.getByTestId('builder-column-0-role'))
    await fireEvent.press(screen.getByRole('radio', { name: /^Reference/ }))
    await fireEvent.press(screen.getByTestId('builder-role-sheet-done'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByLabelText('Step 3 of 3 · Check and name')).toBeTruthy()

    // On-screen Back: the columns; Android Back: the header row, still chosen
    await fireEvent.press(screen.getByTestId('builder-back'))
    expect(screen.getByLabelText('Step 2 of 3 · Columns')).toBeTruthy()
    expect(await pressAndroidBack()).toBe(true)
    expect(screen.getByLabelText('Step 1 of 3 · Header row')).toBeTruthy()
    expect(screen.getByTestId('builder-grid-row-3').props.accessibilityState).toEqual({ selected: true })
    // Tapping the chosen row again keeps the marks
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByRole('button', { name: 'Sr.No.: Reference. Change' })).toBeTruthy()
    await fireEvent.press(screen.getByTestId('builder-next'))
    expect(screen.getByLabelText('Step 3 of 3 · Check and name')).toBeTruthy()
    expect(await pressAndroidBack()).toBe(true)
    expect(await pressAndroidBack()).toBe(true)
    expect(await pressAndroidBack()).toBe(true)
    expect(screen.getByText('Choose file')).toBeTruthy()
  })

  it('closes only the role sheet on Android Back', async () => {
    buildFrom()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    await fireEvent.press(screen.getByTestId('builder-column-0-role'))
    expect(screen.getByText('What is in “Sr.No.”?')).toBeTruthy()

    expect(await pressAndroidBack()).toBe(true)
    expect(screen.queryByText('What is in “Sr.No.”?')).toBeNull()
    expect(screen.getByLabelText('Step 2 of 3 · Columns')).toBeTruthy()
  })

  it('ignores Back while the template saves, but not while it checks for duplicates', async () => {
    let finish: (result: 'importing') => void = () => {}
    actions.saveTemplate.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    buildFrom()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    await fireEvent.changeText(screen.getByTestId('builder-name'), 'Rewards card')
    await fireEvent.changeText(screen.getByTestId('builder-bank'), 'Example Bank')
    // The press settles with the save, so it is awaited last
    const pressing = fireEvent.press(screen.getByTestId('builder-save'))

    expect(await screen.findByText('Saving…')).toBeTruthy()
    expect(screen.getByTestId('builder-back').props.accessibilityState).toMatchObject({ disabled: true })
    expect(await pressAndroidBack()).toBe(true)
    expect(screen.getByLabelText('Step 3 of 3 · Check and name')).toBeTruthy()

    // The save goes on to check for duplicates: Back there stops and goes back to Start
    const { cancel } = useStatementImportStore.getState()
    const cancelled = jest.fn()
    try {
      await act(() => useStatementImportStore.setState({ step: { kind: 'planning' }, cancel: cancelled }))
      expect(await pressAndroidBack()).toBe(true)
      expect(cancelled).toHaveBeenCalled()
    } finally {
      finish('importing')
      await pressing
      useStatementImportStore.setState({ cancel })
    }
  })

  it('goes back to the templates once a template built from the list is saved', async () => {
    mockParams = { template: 'new' }
    actions.saveTemplate.mockResolvedValueOnce('saved')
    buildFrom()
    useStatementImportStore.setState({ purpose: 'template' })
    await renderScreen()

    await fireEvent.press(screen.getByTestId('builder-grid-row-3'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    await fireEvent.press(screen.getByTestId('builder-next'))
    await nameAndSave('Save')

    expect(router.back).toHaveBeenCalled()
  })

  it('cancels building a template by picking another file, or by leaving when editing', async () => {
    buildFrom()
    const { unmount } = await renderScreen()
    await fireEvent.press(screen.getByText('Choose another file'))
    expect(actions.pickFile).toHaveBeenCalledWith({ template: undefined })
    await unmount()

    mockParams = { template: 'new' }
    useStatementImportStore.setState(actions)
    buildFrom()
    await renderScreen()
    await fireEvent.press(screen.getByText('Cancel'))
    expect(router.back).toHaveBeenCalled()
  })

  it('opens the builder at the columns step to edit the template that failed', async () => {
    buildFrom(
      defaultTemplates.find((template) => template.id === 'icici-credit-card')!,
      'columns'
    )
    await renderScreen()

    expect(screen.getByText('What is in each column?')).toBeTruthy()
    expect(screen.getAllByText('Detected')).toHaveLength(3)
  })

  it('shows the file being read with the three steps', async () => {
    useStatementImportStore.setState({
      step: { kind: 'planning' },
      file: { uri: 'content://x', name: 'statement.xls' },
      rowCount: 38,
    })
    await renderScreen()

    expect(screen.getByLabelText('statement.xls, Excel · 38 rows')).toBeTruthy()
    expect(screen.getByLabelText('Checking for duplicates, in progress')).toBeTruthy()
  })

  it('asks for the password of a protected file', async () => {
    useStatementImportStore.setState({
      step: { kind: 'password', wrongPassword: true },
      file: { uri: 'content://x', name: 'secret.xlsx' },
    })
    await renderScreen()

    expect(screen.getByText('That password is not correct.')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('import-password'), 'pw')
    await fireEvent.press(screen.getByTestId('import-open'))
    expect(actions.submitPassword).toHaveBeenCalledWith('pw')
  })

  it('asks which template reads the file, saying which are built in', async () => {
    useStatementImportStore.setState({
      step: {
        kind: 'choose-template',
        templates: [
          { id: '3', name: 'Savings mine', bank: null, origin: 'copy' },
          { id: 'hdfc-savings', name: 'HDFC savings account', bank: 'HDFC', origin: 'built-in' },
        ],
      },
      file: { uri: 'content://x', name: 'statement.csv' },
    })
    await renderScreen()

    expect(screen.getByLabelText('Savings mine, Your copy · replaces the built-in one')).toBeTruthy()
    expect(screen.getByLabelText('HDFC savings account, Built in')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-next'))
    expect(actions.chooseTemplate).toHaveBeenCalledWith('3')
    await fireEvent.press(screen.getByTestId('import-new-template'))
    expect(actions.buildNewTemplate).toHaveBeenCalled()
  })

  it('summarizes the plan, imports, and refreshes the expense lists', async () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { invalidate } = await renderScreen()

    expect(screen.getByLabelText('Period, 2 Mar – 31 Mar 2026')).toBeTruthy()
    expect(screen.getByLabelText('Template, Example Savings (Example Bank)')).toBeTruthy()
    expect(screen.getByLabelText('Account, •••• 4321')).toBeTruthy()
    expect(screen.getByLabelText('New, 1')).toBeTruthy()
    expect(screen.getByLabelText('Already in Rose, 1')).toBeTruthy()

    await act(async () => await fireEvent.press(screen.getByText('Import 1')))

    expect(actions.continueFromSummary).toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['statement-imports'] })
  })

  it('does not refresh when the import was not written', async () => {
    actions.continueFromSummary.mockResolvedValueOnce('stale')
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { invalidate } = await renderScreen()

    await act(async () => await fireEvent.press(screen.getByText('Import 1')))

    expect(invalidate).not.toHaveBeenCalled()
  })

  it('reviews the possible duplicates with their answers', async () => {
    const setSeparate = jest.fn()
    useStatementImportStore.setState({
      step: { kind: 'review', changed: false },
      plan: PLAN,
      reviewPairs: [PAIR as never],
      separate: [1],
      setSeparate,
    })
    await renderScreen()

    expect(screen.getByText('Import, adding 1 as new')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('import-pair-1-same'))
    expect(setSeparate).toHaveBeenCalledWith(1, false)
    await act(async () => await fireEvent.press(screen.getByTestId('import-confirm')))
    expect(actions.commit).toHaveBeenCalled()
  })

  it('lists the new merchants with four quick categories, and finishes the review', async () => {
    useStatementImportStore.setState({ step: { kind: 'merchants' }, merchants: [MERCHANT] })
    const { invalidate } = await renderScreen()

    expect(screen.queryByTestId('import-merchant-0-category-Health')).toBeNull()
    await act(async () => await fireEvent.press(screen.getByTestId('import-merchant-0-category-Groceries')))
    expect(actions.categorize).toHaveBeenCalledWith(0, 'Groceries')
    expect(invalidate).toHaveBeenCalled()

    await act(async () => await fireEvent.press(screen.getByTestId('import-merchant-0-merge')))
    expect(actions.merge).toHaveBeenCalledWith(0, MERCHANT.suggestions[0])

    await fireEvent.press(screen.getByText('Done'))
    expect(actions.finishMerchantReview).toHaveBeenCalled()
  })

  it('links to the last month of the statement when done, or goes back', async () => {
    useStatementImportStore.setState({ step: { kind: 'done' }, plan: PLAN, report: REPORT })
    await renderScreen()

    expect(screen.getByText('Example Savings · 2 Mar – 31 Mar 2026')).toBeTruthy()
    await fireEvent.press(screen.getByText('See March 2026'))
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(shared)/expenses',
      params: { year: '2026', month: '2' },
    })
    await fireEvent.press(screen.getByTestId('import-done'))
    expect(router.back).toHaveBeenCalled()
  })

  it('explains a file it cannot open, and offers another pick', async () => {
    useStatementImportStore.setState({
      step: { kind: 'unsupported-encryption' },
      file: { uri: 'content://x', name: 'old.xls' },
    })
    await renderScreen()

    expect(screen.getByLabelText('old.xls, Excel · protected')).toBeTruthy()
    await fireEvent.press(screen.getByText('Choose another file'))
    expect(actions.pickFile).toHaveBeenCalled()
  })

  it('offers to edit the template that could not read the file', async () => {
    useStatementImportStore.setState({
      step: { kind: 'error', message: 'Why', templateId: 'icici-credit-card' },
      sheetRows: iciciCreditCardRows,
    })
    await renderScreen()

    await fireEvent.press(screen.getByTestId('import-edit-template'))
    expect(actions.editFailedTemplate).toHaveBeenCalled()
  })

  it.each([
    ['Start', { step: { kind: 'pick', notice: null } }, 'out'],
    ['Working, reading', { step: { kind: 'reading' } }, 'start'],
    ['Working, checking', { step: { kind: 'planning' } }, 'start'],
    ['Password', { step: { kind: 'password', wrongPassword: false } }, 'start'],
    ['Can’t open', { step: { kind: 'unsupported-encryption' } }, 'start'],
    ['Which', { step: { kind: 'choose-template', templates: [] as never[] } }, 'start'],
    ['Before importing', { step: { kind: 'summary', changed: false }, plan: PLAN }, 'start'],
    ['Import failed', { step: { kind: 'error', message: 'x' } }, 'start'],
    ['Statement imported', { step: { kind: 'done' }, plan: PLAN, report: REPORT }, 'out'],
  ] as const)('Back on %s goes %s, the same for Android Back', async (_, state, where) => {
    for (const press of ['screen', 'android'] as const) {
      jest.clearAllMocks()
      useStatementImportStore.getState().reset()
      useStatementImportStore.setState({ ...actions, ...state })
      const { unmount } = await renderScreen()

      if (press === 'screen') await fireEvent.press(screen.getByLabelText('Back'))
      else expect(await pressAndroidBack()).toBe(where !== 'out')

      if (where === 'out') {
        if (press === 'screen') expect(router.back).toHaveBeenCalled()
      } else {
        expect(useStatementImportStore.getState().step).toEqual({ kind: 'pick', notice: null })
      }
      await unmount()
    }
  })

  it('goes from Already in Rose? back to Before importing, keeping the answers', async () => {
    for (const press of ['screen', 'android'] as const) {
      useStatementImportStore.setState({
        step: { kind: 'review', changed: false },
        plan: PLAN,
        reviewPairs: [PAIR as never],
        separate: [1],
      })
      const { unmount } = await renderScreen()

      if (press === 'screen') await fireEvent.press(screen.getByLabelText('Back'))
      else expect(await pressAndroidBack()).toBe(true)

      expect(useStatementImportStore.getState()).toMatchObject({ step: { kind: 'summary' }, separate: [1] })
      await unmount()
    }
  })

  it('treats Back on New merchants as Done, and ignores it while importing', async () => {
    useStatementImportStore.setState({ step: { kind: 'merchants' }, merchants: [MERCHANT] })
    const { unmount } = await renderScreen()
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(await pressAndroidBack()).toBe(true)
    expect(actions.finishMerchantReview).toHaveBeenCalledTimes(2)
    await unmount()

    useStatementImportStore.setState({ step: { kind: 'importing' } })
    await renderScreen()
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(await pressAndroidBack()).toBe(true)
    expect(useStatementImportStore.getState().step).toEqual({ kind: 'importing' })
    expect(router.back).not.toHaveBeenCalled()
  })

  it('forgets the import when the screen closes', async () => {
    useStatementImportStore.setState({ step: { kind: 'summary', changed: false }, plan: PLAN })
    const { unmount } = await renderScreen()

    await unmount()

    expect(useStatementImportStore.getState()).toMatchObject({ step: { kind: 'pick', notice: null }, plan: null })
  })
})
