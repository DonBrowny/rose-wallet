import type { Category } from '@/db/schema'
import { getAllCategories } from '@/services/database/categories-repository'
import { recategoriseExpense } from '@/services/database/merchant-category-groups-repository'
import { getMerchantSetting } from '@/services/database/merchants-repository'
import {
  countMerchantExpenses,
  deleteTransaction,
  fetchExpenseDetail,
  restoreTransaction,
} from '@/services/database/transactions-repository'
import { removeFilesOfDeleted } from '@/services/kept-files/kept-files'
import { fetchScreenshot } from '@/services/screenshots/screenshots'
import { talkBackStops } from '@/test-utils/talkback'
import type { ExpenseDetail } from '@/types/expense'
import type { ReadScreenshot } from '@/types/screenshot'
import { hideToast, ToastHost } from '@/ui/molecules/toast/toast-host'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { ExpenseDetailScreen, switchMerchantId } from './expense-detail-screen'

const mockRouter = { push: jest.fn(), back: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: () => {},
  useLocalSearchParams: () => ({ id: '5' }),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/database/merchants-repository')
jest.mock('@/services/screenshots/screenshots', () => ({ fetchScreenshot: jest.fn() }))
jest.mock('@/services/kept-files/kept-files', () => ({ removeFilesOfDeleted: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/merchant-category-groups-repository')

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
  bank: 'ICICI',
  account: '9876',
  monthTotal: 62222,
}

const SCREENSHOT: ReadScreenshot = {
  image: { uri: 'data:image/jpeg;base64,/9j/', width: 1080, height: 2400 },
  crop: { x: 0, y: 200, width: 1080, height: 600 },
  marks: { amount: { x: 400, y: 300, width: 280, height: 100 } },
  reading: { merchant: 'Sunrise Dairy', amount: 560, date: new Date(2026, 11, 14, 9, 21) },
}

const CATEGORIES: Category[] = [
  { id: 9, name: 'Other', parentId: null, isFavorite: true, icon: null, colorSlot: 8 },
  { id: 22, name: 'Groceries', parentId: null, isFavorite: true, icon: 'shopping-cart', colorSlot: 1 },
]

let queryClient: QueryClient

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchExpenseDetail).mockResolvedValue(EXPENSE)
  jest.mocked(deleteTransaction).mockResolvedValue()
  jest.mocked(restoreTransaction).mockResolvedValue()
  jest.mocked(removeFilesOfDeleted).mockResolvedValue()
  jest.mocked(fetchScreenshot).mockResolvedValue(null)
  jest.mocked(getAllCategories).mockResolvedValue(CATEGORIES)
  jest.mocked(countMerchantExpenses).mockResolvedValue(6)
  jest.mocked(getMerchantSetting).mockResolvedValue('automatic')
  jest.mocked(recategoriseExpense).mockResolvedValue()
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => queryClient.clear())

async function renderScreen(shown = true) {
  await render(
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <ExpenseDetailScreen />
        <ToastHost />
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
  if (shown) await screen.findByText('SUNRISE DAIRY')
}

describe('switchMerchantId', () => {
  it('is the merchant, or null for no merchant and for Unknown', () => {
    expect(switchMerchantId({ merchantId: 3, merchantName: 'SUNRISE DAIRY' })).toBe(3)
    expect(switchMerchantId({ merchantId: null, merchantName: 'Unknown' })).toBeNull()
    expect(switchMerchantId({ merchantId: 4, merchantName: 'Unknown' })).toBeNull()
  })
})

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

  it('shows the message, then the part of the screenshot Rose read as one stop, which opens all of it', async () => {
    jest.mocked(fetchScreenshot).mockResolvedValue(SCREENSHOT)
    await renderScreen()

    expect(fetchScreenshot).toHaveBeenCalledWith(undefined, 5)
    const name = 'Read from this screenshot: Sunrise Dairy, ₹560, 14 Dec 2026, 9:21 AM. Kept encrypted on this phone'
    const stops = talkBackStops(screen.container)
    const message = stops.findIndex((stop) => stop.name === 'Parsed from this message')
    const screenshot = stops.findIndex((stop) => stop.name === name)
    expect(message).toBeGreaterThan(-1)
    expect(screenshot).toBeGreaterThan(message)
    expect(stops[screenshot + 1].name).toBe('Recategorise')
    expect(screen.getByTestId('expense-detail-screenshot-image').props.source).toEqual({ uri: SCREENSHOT.image.uri })

    await fireEvent.press(screen.getByRole('button', { name }))
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/expense/[id]/screenshot', params: { id: 5 } })
  })

  it('has no card and says nothing when the screenshot is gone or can’t be read', async () => {
    await renderScreen()
    expect(screen.queryByTestId('expense-detail-screenshot')).toBeNull()
    expect(screen.queryByText(/screenshot/i)).toBeNull()
  })

  it('shows the expense without a card when fetching the screenshot fails', async () => {
    jest.mocked(fetchScreenshot).mockRejectedValue(new Error('disk'))
    await renderScreen()

    expect(screen.getByLabelText('₹560')).toBeTruthy()
    expect(screen.queryByTestId('expense-detail-screenshot')).toBeNull()
  })

  it('waits for the screenshot, so that the buttons don’t move under a finger', async () => {
    let read: (screenshot: ReadScreenshot) => void = () => {}
    jest.mocked(fetchScreenshot).mockImplementation(() => new Promise((resolve) => (read = resolve)))
    await renderScreen(false)
    await waitFor(() => expect(fetchScreenshot).toHaveBeenCalled())
    await act(async () => {})
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()

    await act(async () => read(SCREENSHOT))
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(screen.getByTestId('expense-detail-screenshot')).toBeTruthy()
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

  it('removes the screenshot of the expense once the delete cannot be undone any more', async () => {
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    await act(async () => {})
    expect(removeFilesOfDeleted).not.toHaveBeenCalled()

    await act(() => hideToast())
    expect(removeFilesOfDeleted).toHaveBeenCalledWith(undefined, 5)
  })

  it('keeps the screenshot when the delete is undone', async () => {
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
    await act(async () => {})
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    await act(async () => {})

    expect(restoreTransaction).toHaveBeenCalled()
    expect(removeFilesOfDeleted).not.toHaveBeenCalled()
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

  async function openSheet() {
    await fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))
    await screen.findByText(/^6 past expenses, and Rose suggests it/)
  }

  it('opens Recategorise with the user’s categories, the current one chosen, and the merchant’s past expenses', async () => {
    await renderScreen()
    await openSheet()

    expect(countMerchantExpenses).toHaveBeenCalledWith(undefined, 3, 5)
    expect(screen.getByText('Recategorise · SUNRISE DAIRY')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Other' }).props.accessibilityState).toEqual({ checked: true })
    expect(screen.getByRole('radio', { name: 'Groceries' })).toBeTruthy()
  })

  it('says that Rose still asks about new ones when the user set the merchant to Always ask', async () => {
    jest.mocked(getMerchantSetting).mockResolvedValue('always-ask')
    await renderScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))

    expect(await screen.findByText('6 past expenses. Rose still asks about new ones')).toBeTruthy()
    expect(getMerchantSetting).toHaveBeenCalledWith(undefined, 3)
  })

  it('with the switch off, moves this expense only and refreshes every list and total', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
    await renderScreen()
    await openSheet()

    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Move to Groceries' }))
    await act(async () => {})

    expect(recategoriseExpense).toHaveBeenCalledWith(undefined, {
      id: 5,
      categoryId: 22,
      merchantId: 3,
      allFromMerchant: false,
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses-by-month'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['recent-expenses'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['merchant-expense-count'] })
  })

  it('with the switch on, moves every expense of the merchant', async () => {
    await renderScreen()
    await openSheet()

    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    await fireEvent.press(screen.getByRole('switch'))
    await fireEvent.press(screen.getByRole('button', { name: 'Move to Groceries' }))
    await act(async () => {})

    expect(recategoriseExpense).toHaveBeenCalledWith(undefined, {
      id: 5,
      categoryId: 22,
      merchantId: 3,
      allFromMerchant: true,
    })
  })

  it('leaves the switch out for an expense from no known merchant', async () => {
    jest.mocked(fetchExpenseDetail).mockResolvedValue({ ...EXPENSE, merchantId: 4, merchantName: 'Unknown' })
    await render(
      <GestureHandlerRootView>
        <QueryClientProvider client={queryClient}>
          <ExpenseDetailScreen />
        </QueryClientProvider>
      </GestureHandlerRootView>
    )
    await screen.findByText('Unknown')

    await fireEvent.press(screen.getByRole('button', { name: 'Recategorise' }))

    expect(screen.getByText('Recategorise · Unknown')).toBeTruthy()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(countMerchantExpenses).not.toHaveBeenCalled()
  })

  it('says so when the move fails', async () => {
    jest.mocked(recategoriseExpense).mockRejectedValue(new Error('disk'))
    await renderScreen()
    await openSheet()

    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Move to Groceries' }))
    await act(async () => {})

    expect(screen.getByLabelText('Couldn’t move the expense')).toBeTruthy()
  })
})
