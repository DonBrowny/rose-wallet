import { getOrCreateCategoryIdByName } from '@/services/database/category-names-repository'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import { fetchExpenseDetail, updateTransaction } from '@/services/database/transactions-repository'
import type { ExpenseDetail } from '@/types/expense'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ExpenseEditScreen, parseAmount } from './expense-edit-screen'

const mockRouter = { back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: '5' }),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/merchants-repository')
jest.mock('@/services/database/category-names-repository')
jest.mock('@/services/database/merchant-category-groups-repository')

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
  monthTotal: 62222,
}

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(getOrCreateMerchantIdByName).mockResolvedValue(11)
  jest.mocked(getOrCreateCategoryIdByName).mockResolvedValue(22)
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen(shown = true) {
  await render(
    <QueryClientProvider client={queryClient}>
      <ExpenseEditScreen />
    </QueryClientProvider>
  )
  if (shown) await screen.findByText('AD-ICICIT-S')
}

describe('parseAmount', () => {
  it('reads a number above zero', () => {
    expect(parseAmount('560')).toBe(560)
    expect(parseAmount(' 1,250.50 ')).toBe(1250.5)
  })

  it('is null for nothing, zero, or not a number', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('0')).toBeNull()
    expect(parseAmount('-4')).toBeNull()
    expect(parseAmount('12a')).toBeNull()
  })
})

describe('ExpenseEditScreen', () => {
  it('starts from the saved expense', async () => {
    await renderScreen()

    expect(screen.getByTestId('edit-merchant').props.value).toBe('SUNRISE DAIRY')
    expect(screen.getByTestId('edit-category').props.value).toBe('Other')
    expect(screen.getByTestId('edit-amount').props.value).toBe('560')
    expect(screen.getByText('AD-ICICIT-S')).toBeTruthy()
  })

  it('saves the merchant, category and amount, refreshes the lists, and goes back', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-merchant'), ' Sunrise Dairy ')
    await fireEvent.changeText(screen.getByTestId('edit-category'), 'Groceries')
    await fireEvent.changeText(screen.getByTestId('edit-amount'), '600')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(getOrCreateMerchantIdByName).toHaveBeenCalledWith(undefined, 'Sunrise Dairy')
    expect(getOrCreateCategoryIdByName).toHaveBeenCalledWith(undefined, 'Groceries')
    expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 600, merchantId: 11, categoryId: 22 })
    expect(ensureMerchantCategoryGroup).toHaveBeenCalledWith(undefined, 11, 22)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expense-detail'] })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('keeps Save off while the amount is not a number above zero', async () => {
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-amount'), '')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(updateTransaction).not.toHaveBeenCalled()
    expect(mockRouter.back).not.toHaveBeenCalled()
  })

  it('saves a cleared merchant as Unknown and a cleared category as Other, as before', async () => {
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-merchant'), '  ')
    await fireEvent.changeText(screen.getByTestId('edit-category'), '')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(getOrCreateMerchantIdByName).toHaveBeenCalledWith(undefined, 'Unknown')
    expect(getOrCreateCategoryIdByName).toHaveBeenCalledWith(undefined, 'Other')
  })

  it('goes back without saving', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(updateTransaction).not.toHaveBeenCalled()
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
