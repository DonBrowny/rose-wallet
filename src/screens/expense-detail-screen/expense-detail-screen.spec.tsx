import { deleteTransaction, fetchExpenseDetail, restoreTransaction } from '@/services/database/transactions-repository'
import type { ExpenseDetail } from '@/types/expense'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ExpenseDetailScreen } from './expense-detail-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: '5' }),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')

const EXPENSE: ExpenseDetail = {
  id: 5,
  amount: 560,
  merchantName: 'SUNRISE DAIRY',
  categoryName: 'Other',
  categoryIcon: null,
  categoryColorSlot: null,
  occurredAt: new Date(2026, 11, 14, 9, 21),
  source: 'sms',
  smsSender: 'AD-ICICIT-S',
  smsBody: 'Rs.560.00 spent on ICICI Bank Card XX9876 at SUNRISE DAIRY.',
  bank: 'ICICI',
  account: '9876',
  monthTotal: 62222,
}

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(deleteTransaction).mockResolvedValue()
  jest.mocked(restoreTransaction).mockResolvedValue()
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen(shown = true) {
  await render(
    <QueryClientProvider client={queryClient}>
      <ExpenseDetailScreen />
      <ToastHost />
    </QueryClientProvider>
  )
  if (shown) await screen.findByText('SUNRISE DAIRY')
}

describe('ExpenseDetailScreen', () => {
  it('loads the expense from the link', async () => {
    await renderScreen()

    expect(fetchExpenseDetail).toHaveBeenCalledWith(undefined, 5)
    expect(screen.getByText('SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByLabelText('Share of December, 0.9%')).toBeTruthy()
  })

  it('shows nothing for an expense that is gone', async () => {
    jest.mocked(fetchExpenseDetail).mockResolvedValue(null)
    await renderScreen(false)
    await waitFor(() => expect(fetchExpenseDetail).toHaveBeenCalled())

    expect(screen.queryByTestId('expense-detail-back')).toBeNull()
  })

  it('opens Edit, and goes back', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/expense/[id]/edit', params: { id: 5 } })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('keeps the expense when the question is cancelled', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))

    expect(deleteTransaction).not.toHaveBeenCalled()
    expect(screen.queryByText('Delete expense?')).toBeNull()
  })

  it('deletes after asking, refreshes every list and total, and goes back', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    expect(screen.getByText('Delete expense?')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    await act(async () => {})

    expect(deleteTransaction).toHaveBeenCalledWith(undefined, 5)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['recent-expenses'] })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('offers Undo after the delete, which brings the expense back and refreshes the lists', async () => {
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    await act(async () => {})
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')

    expect(screen.getByLabelText('Expense deleted')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    await act(async () => {})

    expect(restoreTransaction).toHaveBeenCalledWith(undefined, 5)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(screen.queryByLabelText('Expense deleted')).toBeNull()
  })

  it('says so when Undo fails', async () => {
    jest.mocked(restoreTransaction).mockRejectedValue(new Error('disk'))
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    await act(async () => {})

    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    await act(async () => {})

    expect(screen.getByLabelText('Couldn’t bring the expense back')).toBeTruthy()
  })
})
