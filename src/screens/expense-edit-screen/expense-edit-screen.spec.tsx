import type { Category } from '@/db/schema'
import { getAllCategories } from '@/services/database/categories-repository'
import { findMerchantByAnyName } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { getMerchantSetting, getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import {
  countMerchantExpenses,
  fetchExpenseDetail,
  updateTransaction,
} from '@/services/database/transactions-repository'
import type { ExpenseDetail } from '@/types/expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { ExpenseEditScreen, parseAmount } from './expense-edit-screen'

const mockRouter = { back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: '5' }),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/merchants-repository')
jest.mock('@/services/database/merchant-aliases-repository')
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/merchant-category-groups-repository')

jest.mock('@/ui/molecules/toast/toast-host', () => ({
  ...jest.requireActual('@/ui/molecules/toast/toast-host'),
  showToast: jest.fn(),
}))

const EXPENSE: ExpenseDetail = {
  id: 5,
  amount: 560,
  merchantId: 3,
  merchantName: 'SUNRISE DAIRY',
  categoryId: 9,
  categoryName: 'Other',
  categoryIcon: null,
  categoryColorSlot: null,
  occurredAt: new Date(2026, 11, 14, 9, 21),
  source: 'sms',
  smsSender: 'AD-ICICIT-S',
  smsBody: 'Rs.560.00 spent on ICICI Bank Card XX9876 at SUNRISE DAIRY.',
  monthTotal: 62222,
}

const CATEGORIES: Category[] = [
  { id: 9, name: 'Other', parentId: null, isFavorite: true, icon: null, colorSlot: 8 },
  { id: 22, name: 'Groceries', parentId: null, isFavorite: true, icon: 'shopping-cart', colorSlot: 1 },
]

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(getOrCreateMerchantIdByName).mockResolvedValue(11)
  jest.mocked(getAllCategories).mockResolvedValue(CATEGORIES)
  jest.mocked(countMerchantExpenses).mockResolvedValue(6)
  jest.mocked(getMerchantSetting).mockResolvedValue('automatic')
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen(shown = true) {
  await render(
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <ExpenseEditScreen />
      </QueryClientProvider>
    </GestureHandlerRootView>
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
    expect(screen.getByRole('button', { name: 'Category, Other' })).toBeTruthy()
    expect(screen.getByTestId('edit-amount').props.value).toBe('560')
    expect(screen.getByText('AD-ICICIT-S')).toBeTruthy()
  })

  async function moveTo(name: string, allFromMerchant: boolean) {
    await fireEvent.press(screen.getByTestId('edit-category'))
    await screen.findByText(/^6 past expenses, and Rose suggests it/)
    await fireEvent.press(screen.getByRole('radio', { name }))
    if (allFromMerchant) await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(screen.getByTestId('recategorise-move'))
  }

  it('says that Rose still asks about new ones when the user set the merchant to Always ask', async () => {
    jest.mocked(getMerchantSetting).mockResolvedValue('always-ask')
    await renderScreen()
    await fireEvent.press(screen.getByTestId('edit-category'))

    expect(await screen.findByText('6 past expenses. Rose still asks about new ones')).toBeTruthy()
  })

  it('saves the merchant, the category chosen in the sheet and the amount, refreshes the lists, and goes back', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()

    await moveTo('Groceries', false)
    expect(screen.getByRole('button', { name: 'Category, Groceries' })).toBeTruthy()
    // Nothing is saved before Save.
    expect(updateTransaction).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByTestId('edit-merchant'), ' Sunrise Dairy ')
    await fireEvent.changeText(screen.getByTestId('edit-amount'), '600')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(getOrCreateMerchantIdByName).toHaveBeenCalledWith(undefined, 'Sunrise Dairy')
    expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 600, merchantId: 11, categoryId: 22 })
    // With the switch off, the merchant's other expenses and its category stay as they are.
    expect(setMerchantCategory).not.toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expense-detail'] })
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('with the switch on, moves every expense of the merchant on Save', async () => {
    await renderScreen()

    await moveTo('Groceries', true)
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 560, merchantId: 11, categoryId: 22 })
    expect(setMerchantCategory).toHaveBeenCalledWith(undefined, 11, 22, { moveAll: true })
  })

  it('leaves the switch out once the merchant is renamed, and moves only this expense', async () => {
    await renderScreen()

    await moveTo('Groceries', true)
    await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'Sunrise Milk Co')
    await fireEvent.press(screen.getByTestId('edit-category'))
    expect(screen.queryByRole('switch')).toBeNull()
    await fireEvent.press(screen.getByTestId('recategorise-cancel'))
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 560, merchantId: 11, categoryId: 22 })
    expect(setMerchantCategory).not.toHaveBeenCalled()
  })

  it('keeps an uncategorized expense uncategorized when only the amount changes', async () => {
    jest.mocked(fetchExpenseDetail).mockResolvedValue({ ...EXPENSE, categoryId: null, categoryName: 'Uncategorized' })
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-amount'), '600')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 600, merchantId: 11, categoryId: null })
  })

  it('keeps Save off while the amount is not a number above zero', async () => {
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-amount'), '')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(updateTransaction).not.toHaveBeenCalled()
    expect(mockRouter.back).not.toHaveBeenCalled()
  })

  it('saves a cleared merchant as none', async () => {
    await renderScreen()

    await fireEvent.changeText(screen.getByTestId('edit-merchant'), '  ')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await act(async () => {})

    expect(getOrCreateMerchantIdByName).not.toHaveBeenCalled()
    expect(updateTransaction).toHaveBeenCalledWith(undefined, expect.objectContaining({ merchantId: null }))
  })

  describe('a typed expense', () => {
    const typed = (merchantId: number | null, merchantName: string): ExpenseDetail => ({
      ...EXPENSE,
      source: 'manual',
      smsSender: undefined,
      smsBody: undefined,
      merchantId,
      merchantName,
    })

    async function renderTyped(expense: ExpenseDetail) {
      jest.mocked(fetchExpenseDetail).mockResolvedValue(expense)
      await renderScreen(false)
      await screen.findByLabelText('What was it?')
    }

    async function save() {
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
      await act(async () => {})
    }

    it('starts with an empty name when it has none, and stays without one', async () => {
      await renderTyped(typed(null, 'Unknown'))
      expect(screen.getByTestId('edit-merchant').props.value).toBe('')

      await fireEvent.changeText(screen.getByTestId('edit-amount'), '600')
      await save()

      expect(getOrCreateMerchantIdByName).not.toHaveBeenCalled()
      expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 600, merchantId: null, categoryId: 9 })
    })

    it('loses its merchant when the name is cleared', async () => {
      await renderTyped(typed(3, 'Chai with Anjali'))
      expect(screen.getByTestId('edit-merchant').props.value).toBe('Chai with Anjali')

      await fireEvent.changeText(screen.getByTestId('edit-merchant'), ' ')
      await save()

      expect(getOrCreateMerchantIdByName).not.toHaveBeenCalled()
      expect(updateTransaction).toHaveBeenCalledWith(undefined, { id: 5, amount: 560, merchantId: null, categoryId: 9 })
    })

    it('gets a merchant when it is given a name', async () => {
      await renderTyped(typed(null, 'Unknown'))

      await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'Auto to office')
      await save()

      expect(getOrCreateMerchantIdByName).toHaveBeenCalledWith(undefined, 'Auto to office')
      expect(updateTransaction).toHaveBeenCalledWith(undefined, expect.objectContaining({ merchantId: 11 }))
    })

    it('finds the merchant whatever its capitals, as New expense does', async () => {
      jest.mocked(findMerchantByAnyName).mockResolvedValueOnce({ id: 4, name: 'Swiggy' })
      await renderTyped(typed(null, 'Unknown'))

      await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'swiggy')
      await save()

      expect(findMerchantByAnyName).toHaveBeenCalledWith(undefined, 'swiggy')
      expect(updateTransaction).toHaveBeenCalledWith(undefined, expect.objectContaining({ merchantId: 4 }))
    })

    it('says where it went when the name is another name of a merchant', async () => {
      jest.mocked(findMerchantByAnyName).mockResolvedValueOnce({ id: 4, name: 'Swiggy' })
      await renderTyped(typed(null, 'Unknown'))

      await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'Swiggy Instamart')
      await save()

      expect(updateTransaction).toHaveBeenCalledWith(undefined, expect.objectContaining({ merchantId: 4 }))
      expect(showToast).toHaveBeenCalledWith({ message: 'Saved under Swiggy' })
    })

    it('keeps a change of capitals', async () => {
      await renderTyped(typed(3, 'auto to office'))

      await fireEvent.changeText(screen.getByTestId('edit-merchant'), 'Auto to office')
      await save()

      expect(findMerchantByAnyName).not.toHaveBeenCalled()
      expect(getOrCreateMerchantIdByName).toHaveBeenCalledWith(undefined, 'Auto to office')
    })
  })

  it('goes back without saving', async () => {
    await renderScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))

    expect(updateTransaction).not.toHaveBeenCalled()
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })
})
