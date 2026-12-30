import type { StatementImport } from '@/db/schema'
import { IMPORTS } from '@/gallery/sample-imports'
import { changeAddingReceipts } from '@/hooks/use-expense-receipts'
import { SMS_TRANSACTIONS_QUERY_KEY } from '@/hooks/use-sms-transactions'
import { countReceiptsOfImport } from '@/services/database/receipts-repository'
import { getStatementImports } from '@/services/database/statement-imports-repository'
import { fetchIdsOfImport } from '@/services/database/transactions-repository'
import { removeFilesOfGone } from '@/services/kept-files/kept-files'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { settle } from '@/test-utils/settle'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { StatementImportsScreen } from './statement-imports-screen'

const mockRouter = { back: jest.fn(), dismissTo: jest.fn() }

jest.mock('rose-sms-reader', () => ({}))
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => 'db' }))
jest.mock('@/services/database/statement-imports-repository', () => ({ getStatementImports: jest.fn() }))
jest.mock('@/services/database/receipts-repository', () => ({ countReceiptsOfImport: jest.fn() }))
jest.mock('@/services/database/transactions-repository', () => ({ fetchIdsOfImport: jest.fn(async () => []) }))
let mockIsOn = true
jest.mock('@/utils/receipt/receipts-on', () => ({
  get RECEIPTS_ON() {
    return mockIsOn
  },
}))
jest.mock('@/services/kept-files/kept-files', () => ({ removeFilesOfGone: jest.fn() }))
jest.mock('@/services/statement-import/undo-statement-import', () => ({ undoStatementImport: jest.fn() }))

let stored: StatementImport[]
let queryClient: QueryClient

async function renderScreen() {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  await render(
    <QueryClientProvider client={queryClient}>
      <StatementImportsScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  await settle()
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  jest.clearAllMocks()
  stored = IMPORTS
  mockIsOn = true
  jest.mocked(countReceiptsOfImport).mockResolvedValue(0)
  jest.mocked(getStatementImports).mockImplementation(async () => stored)
  jest.mocked(undoStatementImport).mockImplementation(async (_, id) => {
    stored = stored.filter((record) => record.id !== id)
    return 30
  })
})

describe('StatementImportsScreen', () => {
  it('asks before undoing an import, and Cancel undoes nothing', async () => {
    await renderScreen()

    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    expect(screen.getByText('Undo this import?')).toBeTruthy()
    await press('Cancel')
    await settle()

    expect(screen.queryByText('Undo this import?')).toBeNull()
    expect(undoStatementImport).not.toHaveBeenCalled()
    expect(screen.getByTestId('imports-card-3')).toBeTruthy()
  })

  it('says that the receipts of its expenses go too', async () => {
    jest.mocked(countReceiptsOfImport).mockResolvedValue(2)
    await renderScreen()
    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    expect(screen.getByText(/ The 2 receipts kept with them are deleted too\.$/)).toBeTruthy()
    expect(countReceiptsOfImport).toHaveBeenCalledWith('db', 3)
  })

  it('counts a receipt that is still being stored, of the expenses it added only', async () => {
    jest.mocked(countReceiptsOfImport).mockResolvedValue(1)
    jest.mocked(fetchIdsOfImport).mockResolvedValue([7])
    changeAddingReceipts(7, 2)
    changeAddingReceipts(8, 1)
    await renderScreen()
    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    expect(fetchIdsOfImport).toHaveBeenCalledWith('db', 3, [7, 8])
    expect(screen.getByText(/ The 3 receipts kept with them are deleted too\.$/)).toBeTruthy()
    changeAddingReceipts(7, -2)
    changeAddingReceipts(8, -1)
  })

  it('asks nothing, and undoes nothing, when they can’t be counted', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(countReceiptsOfImport).mockRejectedValue(new Error('disk'))
    await renderScreen()
    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    await settle()
    expect(screen.queryByText('Undo this import?')).toBeNull()
    expect(screen.getByLabelText('Couldn’t undo the import')).toBeTruthy()
  })

  it('counts none in a build where receipts are off', async () => {
    mockIsOn = false
    await renderScreen()
    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    expect(screen.getByText(/ You can import the file again later\.$/)).toBeTruthy()
    expect(countReceiptsOfImport).not.toHaveBeenCalled()
  })

  it('undoes the import once confirmed, and its card goes', async () => {
    await renderScreen()
    queryClient.setQueryData([SMS_TRANSACTIONS_QUERY_KEY], [])

    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    await fireEvent.press(
      within(screen.getByTestId('imports-undo-dialog')).getByRole('button', { name: 'Undo import' })
    )
    await settle()

    expect(undoStatementImport).toHaveBeenCalledWith('db', 3)
    // A message that a scan linked to one of its expenses waits again, so Home's count is read again.
    expect(queryClient.getQueryState([SMS_TRANSACTIONS_QUERY_KEY])?.isInvalidated).toBe(true)
    // Those of its expenses.
    expect(removeFilesOfGone).toHaveBeenCalledWith('db')
    expect(screen.queryByTestId('imports-card-3')).toBeNull()
    expect(screen.getByTestId('imports-card-2')).toBeTruthy()
  })

  it('holds Undo import until the list no longer has the undone import', async () => {
    await renderScreen()
    let reload: () => void = () => {}
    jest
      .mocked(getStatementImports)
      .mockImplementationOnce(() => new Promise((resolve) => (reload = () => resolve(stored))))

    await press('Undo import of HDFC-savings-Dec-2026.xlsx')
    await fireEvent.press(
      within(screen.getByTestId('imports-undo-dialog')).getByRole('button', { name: 'Undo import' })
    )
    await settle()
    expect(screen.getByRole('button', { name: 'Undo import of HDFC-savings-Dec-2026.xlsx' })).toBeDisabled()

    reload()
    await settle()
    expect(screen.queryByTestId('imports-card-3')).toBeNull()
  })

  it('says so when an import could not be undone', async () => {
    jest.mocked(undoStatementImport).mockRejectedValue(new Error('locked'))
    await renderScreen()

    await press('Undo import of coop-statement.csv')
    await fireEvent.press(
      within(screen.getByTestId('imports-undo-dialog')).getByRole('button', { name: 'Undo import' })
    )
    await settle()

    expect(screen.getByText('Couldn’t undo the import')).toBeTruthy()
    expect(screen.getByTestId('imports-card-1')).toBeTruthy()
  })

  it('shows No imports yet without imports, and its button opens the import flow', async () => {
    stored = []
    await renderScreen()

    expect(screen.getByText('No imports yet')).toBeTruthy()
    await press('Import a statement')

    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(shared)/import-statement')
  })

  it('tries again when the imports could not be loaded', async () => {
    jest.mocked(getStatementImports).mockRejectedValueOnce(new Error('locked'))
    await renderScreen()

    await press('Try again')
    await settle()

    expect(screen.getByTestId('imports-card-3')).toBeTruthy()
  })

  it('goes back with Back', async () => {
    await renderScreen()

    await press('Back')

    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
