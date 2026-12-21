import type { Category } from '@/db/schema'
import { getFavoriteCategories } from '@/services/database/categories-repository'
import { fetchExpensesByMonth, fetchRecentExpenses } from '@/services/database/transactions-repository'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SmsSyncService, type SyncResult } from '@/services/sms-parsing/sms-sync-service'
import type { Expense } from '@/types/expense'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { HomeScreen } from './home-screen'

const mockRouter = { push: jest.fn(), navigate: jest.fn() }

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({
  SmsSyncService: { syncWithQueue: jest.fn(), triageQueue: jest.fn() },
}))
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const food: Category = { id: 1, name: 'Food', parentId: null, isFavorite: true, icon: 'food', colorSlot: 0 }
const bills: Category = { ...food, id: 2, name: 'Bills', icon: 'bills', colorSlot: 3 }

function expense(id: number, amount: number, occurredAt: Date): Expense {
  return {
    id,
    amount,
    merchantName: `Merchant ${id}`,
    categoryName: 'Food',
    categoryIcon: 'food',
    categoryColorSlot: 0,
    occurredAt,
    source: 'sms',
  }
}

const TODAY = new Date(2026, 7, 18, 9, 12)
const EARLIER = new Date(2026, 7, 3, 10)

let queryClient: QueryClient
let changeAppState: (state: AppStateStatus) => void

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 7, 18, 9, 30) })
  jest.clearAllMocks()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeAppState = listener
    return { remove: jest.fn() }
  })
  storage.set(MMKV_KEYS.BUDGET.MONTHLY_BUDGET, 60000)
  storage.remove(MMKV_KEYS.SMS.BANNER_DISMISSED_AT)
  storage.remove(MMKV_KEYS.SMS.BANNER_DISMISS_COUNT)
  setSmsAccess(true)
  setQueue(0)
  jest.mocked(getFavoriteCategories).mockResolvedValue([food, bills])
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  jest.useRealTimers()
})

function setSmsAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

function setQueue(length: number) {
  const extracted = Array.from({ length }, (_, id) => ({
    sms: { id: String(id), body: 'Rs.480 debited', address: 'AD-HDFCBK-S', date: id },
    patternId: 1,
    amount: 480,
    type: 'debit',
  }))
  const result = { extracted, candidates: [], heldBack: [], ignored: 0, totalRead: length } as unknown as SyncResult
  jest.mocked(SmsSyncService.syncWithQueue).mockResolvedValue(result)
  jest.mocked(SmsSyncService.triageQueue).mockResolvedValue(result)
}

async function renderHome(expenses: Expense[]) {
  jest.mocked(fetchExpensesByMonth).mockResolvedValue(expenses)
  jest.mocked(fetchRecentExpenses).mockResolvedValue(expenses.slice(0, 5))
  await render(
    <QueryClientProvider client={queryClient}>
      <HomeScreen />
    </QueryClientProvider>,
    { wrapper: GestureHandlerRootView }
  )
  await act(() => jest.advanceTimersByTimeAsync(10))
}

describe('HomeScreen', () => {
  it('shows the month from the database against the saved budget', async () => {
    await renderHome([expense(1, 2240, TODAY), expense(2, 40560, EARLIER)])

    expect(screen.getByText('August 2026')).toBeTruthy()
    expect(screen.getByText('₹7,961 ahead of pace')).toBeTruthy()
    expect(screen.getByText('over daily')).toBeTruthy()
    expect(screen.getByLabelText('Food, ₹42,800, 100% of this month')).toBeTruthy()
    await fireEvent.press(screen.getByText('All'))
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/categories')
  })

  it('opens a recent expense, and the whole month', async () => {
    await renderHome([expense(1, 480, TODAY), expense(2, 120, EARLIER)])

    await fireEvent.press(screen.getByLabelText(/^Merchant 1/))
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/expense/[id]', params: { id: 1 } })
    await fireEvent.press(screen.getByText('See all 2'))
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/expenses')
  })

  it('opens History and Settings from the header', async () => {
    await renderHome([])
    await fireEvent.press(screen.getByLabelText('History'))
    expect(mockRouter.push).toHaveBeenLastCalledWith('/(shared)/history')
    await fireEvent.press(screen.getByLabelText('Settings'))
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/(tabs)/settings')
  })

  it.each([
    ['Type it in', '/(shared)/manual-entry'],
    ['Scan messages', '/(shared)/add-expense'],
    ['Import a statement', '/(shared)/import-statement'],
  ])('opens %s from the add sheet and closes the sheet', async (option, href) => {
    await renderHome([expense(1, 1000, EARLIER)])
    await fireEvent.press(screen.getByTestId('home-add'))
    await fireEvent.press(screen.getByText(option))

    expect(mockRouter.push).toHaveBeenCalledWith(href)
    expect(screen.queryByText(option)).toBeNull()
  })

  it('updates the meter at once when the budget changes', async () => {
    await renderHome([expense(1, 1000, EARLIER)])
    await fireEvent.press(screen.getByText('of ₹60,000 budget'))
    expect(screen.getByText('August budget')).toBeTruthy()

    await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    await fireEvent.press(screen.getByText('Save budget'))

    expect(screen.getByText('of ₹62,500 budget')).toBeTruthy()
  })

  it('starts with no budget, and shows the meter once one is saved', async () => {
    storage.remove(MMKV_KEYS.BUDGET.MONTHLY_BUDGET)
    await renderHome([expense(1, 1000, EARLIER)])
    expect(screen.queryByTestId('home-gauge')).toBeNull()

    await fireEvent.press(screen.getByText('Set a budget'))
    await fireEvent.press(screen.getByText('Save budget'))

    expect(screen.getByText('of ₹60,000 budget')).toBeTruthy()
  })

  it.each([
    ['Scan your bank SMS', '/(shared)/add-expense'],
    ['Type one in', '/(shared)/manual-entry'],
    ['Import a statement', '/(shared)/import-statement'],
  ])('opens %s from the empty Home', async (title, href) => {
    await renderHome([])
    await fireEvent.press(screen.getByText(title))
    expect(mockRouter.push).toHaveBeenCalledWith(href)
  })

  it('shows a skeleton until every query has answered', async () => {
    jest.mocked(getFavoriteCategories).mockReturnValue(new Promise(() => {}))
    await renderHome([expense(1, 1000, EARLIER)])
    expect(screen.getByTestId('home-loading')).toBeTruthy()
  })

  it('shows an error when the month cannot be read, and reads it again', async () => {
    jest.mocked(getFavoriteCategories).mockRejectedValueOnce(new Error('disk I/O error'))
    await renderHome([expense(1, 1000, EARLIER)])
    expect(screen.getByText('Something went wrong')).toBeTruthy()

    await fireEvent.press(screen.getByText('Try again'))
    await act(() => jest.advanceTimersByTimeAsync(10))
    expect(screen.getByTestId('home-gauge')).toBeTruthy()
    expect(fetchExpensesByMonth).toHaveBeenCalledTimes(1)
  })

  it('asks for SMS access from the banner', async () => {
    setSmsAccess(false)
    jest.mocked(allowSmsAccess).mockResolvedValue(true)
    await renderHome([expense(1, 1000, EARLIER)])

    await fireEvent.press(screen.getByText('Allow SMS access'))
    await act(() => jest.advanceTimersByTimeAsync(10))
    expect(screen.queryByTestId('home-sms-banner')).toBeNull()
  })

  it('leads to the messages that wait for review, and reads new ones when the app comes back', async () => {
    setQueue(2)
    await renderHome([expense(1, 1000, EARLIER)])

    await fireEvent.press(screen.getByText('2 messages read on-device'))
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/add-expense')

    setQueue(3)
    jest.setSystemTime(new Date(2026, 7, 18, 10))
    await act(() => changeAppState('active'))
    await act(() => jest.advanceTimersByTimeAsync(10))
    expect(screen.getByText('3 messages read on-device')).toBeTruthy()
  })

  it('shows the month when the messages cannot be read', async () => {
    jest.mocked(SmsSyncService.syncWithQueue).mockRejectedValue(new Error('SMS reading is not available'))
    await renderHome([expense(1, 1000, EARLIER)])

    expect(screen.getByTestId('home-gauge')).toBeTruthy()
    expect(screen.queryByText(/not available/)).toBeNull()
  })

  it('hides the SMS banner on Not now', async () => {
    setSmsAccess(false)
    await renderHome([expense(1, 1000, EARLIER)])
    await fireEvent.press(screen.getByText('Not now'))
    expect(screen.queryByTestId('home-sms-banner')).toBeNull()
  })

  it('moves to the new month when the app comes back after midnight', async () => {
    await renderHome([expense(1, 1000, EARLIER)])
    jest.mocked(fetchExpensesByMonth).mockResolvedValue([])
    jest.setSystemTime(new Date(2026, 8, 1, 0, 5))

    await act(() => changeAppState('active'))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(screen.getByText('September 2026')).toBeTruthy()
    expect(screen.getByText('Fresh month · 30 days to go')).toBeTruthy()
    expect(fetchExpensesByMonth).toHaveBeenLastCalledWith(undefined, 2026, 8)
  })
})
