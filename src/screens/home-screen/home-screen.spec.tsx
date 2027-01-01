import type { Category } from '@/db/schema'
import { invalidateExpenseQueries } from '@/hooks/invalidate-expense-queries'
import { restartGettingStarted } from '@/hooks/use-getting-started'
import { endTour, useTourStore } from '@/hooks/use-tour-store'
import { getFavoriteCategories } from '@/services/database/categories-repository'
import {
  countExpensesAdded,
  fetchExpensesByMonth,
  fetchRecentExpenses,
} from '@/services/database/transactions-repository'
import { countReviewedFormats, getPatterns } from '@/services/database/patterns-repository'
import { getSmsLeftToUser } from '@/services/database/sms-messages-repository'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SmsSyncService, type SyncResult } from '@/services/sms-parsing/sms-sync-service'
import { findSureSpends } from '@/services/transaction-ingest/find-sure-spends'
import { answerMeasure } from '@/test-utils/answer-measure'
import { forgetUnsaved, noteUnsaved } from '@/services/shared-payment/unsaved-payments'
import * as roseShare from '@/services/share/rose-share'
import type { Expense } from '@/types/expense'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { HomeScreen } from './home-screen'

const mockRouter = { push: jest.fn() }

let mockIsFocused = true

jest.mock('expo-router', () => ({
  useIsFocused: () => mockIsFocused,
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/categories-repository')
jest.mock('@/services/database/patterns-repository')
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/transaction-ingest/find-sure-spends')
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({
  SmsSyncService: { syncWithQueue: jest.fn(), triageQueue: jest.fn(), triageStored: jest.fn() },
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
  storage.remove(MMKV_KEYS.SMS.LAST_READ_AT)
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT)
  storage.remove(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT)
  storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, true)
  mockIsFocused = true
  endTour()
  setSmsAccess(true)
  setQueue(0)
  jest.mocked(findSureSpends).mockResolvedValue([])
  jest.mocked(getPatterns).mockResolvedValue({ active: [], rejected: [] })
  jest.mocked(getSmsLeftToUser).mockResolvedValue([])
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
  jest.mocked(SmsSyncService.triageStored).mockResolvedValue({ ...result, extracted: [] })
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
    expect(mockRouter.push).toHaveBeenLastCalledWith('/(shared)/settings')
  })

  it.each([
    ['Type it in', '/(shared)/manual-entry'],
    ['Scan SMS', '/(shared)/add-expense'],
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

  it('reads no messages when it opens, when it is shown again, or when the app comes back', async () => {
    await renderHome([expense(1, 1000, EARLIER)])
    jest.setSystemTime(new Date(2026, 7, 18, 10))
    await act(() => changeAppState('active'))
    await act(() => jest.advanceTimersByTimeAsync(10))
    await screen.unmount()
    await renderHome([expense(1, 1000, EARLIER)])

    expect(SmsSyncService.syncWithQueue).not.toHaveBeenCalled()
    expect(SmsSyncService.triageQueue).toHaveBeenCalled()
  })

  it.each([
    ['the add sheet', [expense(1, 1000, EARLIER)], 'Scan SMS'],
    ['the ways in of an empty Home', [], 'Scan your bank SMS'],
  ])('reads them on a tap on "Scan SMS", from %s', async (_, expenses, option) => {
    await renderHome(expenses)
    if (expenses.length > 0) await fireEvent.press(screen.getByTestId('home-add'))
    await fireEvent.press(screen.getByText(option))
    await act(() => jest.advanceTimersByTimeAsync(10))

    expect(SmsSyncService.syncWithQueue).toHaveBeenCalledTimes(1)
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/add-expense')
  })

  it('says on the add sheet how many spends wait, and nothing about it on Home', async () => {
    setQueue(3)
    await renderHome([expense(1, 1000, EARLIER)])
    expect(screen.queryByText(/messages read|waiting/)).toBeNull()

    await fireEvent.press(screen.getByTestId('home-add'))
    expect(screen.getByRole('button', { name: 'Scan SMS, 3 waiting for review' })).toBeTruthy()
  })

  it('shows the month when the waiting messages cannot be read', async () => {
    jest.mocked(SmsSyncService.triageQueue).mockRejectedValue(new Error('disk I/O error'))
    await renderHome([expense(1, 1000, EARLIER)])

    expect(screen.getByTestId('home-gauge')).toBeTruthy()
    expect(screen.queryByText(/disk/)).toBeNull()
  })

  it('hides the SMS banner on Not now', async () => {
    setSmsAccess(false)
    await renderHome([expense(1, 1000, EARLIER)])
    await fireEvent.press(screen.getByText('Not now'))
    expect(screen.queryByTestId('home-sms-banner')).toBeNull()
  })

  it('stacks its banners, and moves the next one up on Not now', async () => {
    setSmsAccess(false)
    await renderHome([expense(1, 64300, EARLIER)])
    expect(screen.getByLabelText(/^Rose isn’t reading your bank SMS.* 1 more notice$/)).toBeTruthy()
    expect(screen.queryByTestId('home-over-banner')).toBeNull()

    await fireEvent.press(screen.getByText('Not now'))
    expect(screen.queryByTestId('home-sms-banner')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: /^August’s budget is used up, .* Adjust$/ }))
    expect(screen.getByText('August budget')).toBeTruthy()
  })

  describe('when a scan is due', () => {
    const DAY = 24 * 60 * 60 * 1000
    const banner = () => screen.queryByTestId('home-scan-due')

    beforeEach(() => {
      storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now() - 5 * DAY)
    })

    it('says when the last scan was, and opening Home reads no message', async () => {
      await renderHome([expense(1, 1000, EARLIER)])
      expect(screen.getByText('Last scan was 5 days ago')).toBeTruthy()
      expect(SmsSyncService.syncWithQueue).not.toHaveBeenCalled()
    })

    it('says nothing to someone who has never scanned', async () => {
      storage.remove(MMKV_KEYS.SMS.LAST_READ_AT)
      await renderHome([expense(1, 1000, EARLIER)])
      expect(banner()).toBeNull()
    })

    it('starts the scan and opens the review on Scan SMS, and goes once the inbox is read', async () => {
      await renderHome([expense(1, 1000, EARLIER)])
      await fireEvent.press(screen.getByTestId('home-scan-due-scan'))
      await act(() => jest.advanceTimersByTimeAsync(10))

      expect(SmsSyncService.syncWithQueue).toHaveBeenCalledTimes(1)
      expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/add-expense')
      expect(banner()).toBeNull()
    })

    it('stays after a scan whose read failed', async () => {
      jest.mocked(SmsSyncService.syncWithQueue).mockRejectedValue(new Error('READ_FAILED'))
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      await renderHome([expense(1, 1000, EARLIER)])
      await fireEvent.press(screen.getByTestId('home-scan-due-scan'))
      await act(() => jest.advanceTimersByTimeAsync(10))

      expect(SmsSyncService.syncWithQueue).toHaveBeenCalledTimes(1)
      expect(banner()).toBeTruthy()
      jest.mocked(console.warn).mockRestore()
    })

    it('goes on Not now', async () => {
      await renderHome([expense(1, 1000, EARLIER)])
      await fireEvent.press(screen.getByTestId('home-scan-due-later'))
      expect(banner()).toBeNull()
    })

    it('leaves the place to the SMS access banner while access is off, also when that one was put off', async () => {
      setSmsAccess(false)
      await renderHome([expense(1, 1000, EARLIER)])
      expect(screen.getByTestId('home-sms-banner')).toBeTruthy()
      expect(banner()).toBeNull()

      await fireEvent.press(screen.getByText('Not now'))
      expect(screen.queryByTestId('home-sms-banner')).toBeNull()
      expect(banner()).toBeNull()
    })

    it('comes after a payment that was not saved and before the budget, and the first says 2 more notices', async () => {
      AppState.currentState = 'active'
      jest.spyOn(roseShare, 'isShareInFront').mockReturnValue(false)
      setEncryptionSecret(generateSecret())
      noteUnsaved({ receipt: 'a', merchant: 'Book Nook', amount: 640 })
      await renderHome([expense(1, 64300, EARLIER)])

      const first = screen.getByRole('button', { name: /^A payment wasn’t saved, .* Close, 2 more notices$/ })
      expect(banner()).toBeNull()
      await fireEvent.press(first)

      expect(screen.getByLabelText(/^Last scan was 5 days ago.* 1 more notice$/)).toBeTruthy()
      expect(screen.queryByTestId('home-over-banner')).toBeNull()
      await fireEvent.press(screen.getByTestId('home-scan-due-later'))
      expect(screen.getByTestId('home-over-banner')).toBeTruthy()

      await act(async () => forgetUnsaved('a'))
      jest.mocked(roseShare.isShareInFront).mockRestore()
    })
  })

  describe('a shared payment that was not saved after the user had left', () => {
    const KEY = MMKV_KEYS.SHARE.UNSAVED_PAYMENTS
    const banner = () => screen.queryByTestId('home-unsaved-banner')
    let isCovered: boolean
    const setInFront = (state: AppStateStatus) => {
      AppState.currentState = state
    }

    beforeEach(() => {
      AppState.currentState = 'active'
      isCovered = false
      jest.spyOn(roseShare, 'isShareInFront').mockImplementation(() => isCovered)
      setEncryptionSecret(generateSecret())
      noteUnsaved({ receipt: 'a', merchant: 'Book Nook', amount: 640 })
    })

    afterEach(async () => {
      await act(async () => forgetUnsaved('a'))
      jest.mocked(roseShare.isShareInFront).mockRestore()
    })

    it('is told once: nothing of it stays on the phone, and Close takes the banner away', async () => {
      await renderHome([expense(1, 1000, EARLIER)])
      expect(screen.getByText(/^₹640 to Book Nook\. /)).toBeTruthy()
      expect(storage.contains(KEY)).toBe(false)

      await fireEvent.press(screen.getByRole('button', { name: /^A payment wasn’t saved, .* Close$/ }))
      expect(banner()).toBeNull()
    })

    it.each([
      ['Home is not on top', () => (mockIsFocused = false), () => (mockIsFocused = true)],
      ['Rose is behind', () => setInFront('background'), () => setInFront('active')],
      ['the share sheet is in front', () => (isCovered = true), () => (isCovered = false)],
    ])('waits while %s', async (_, cover, uncover) => {
      cover()
      await renderHome([expense(1, 1000, EARLIER)])
      expect(banner()).toBeNull()
      expect(storage.contains(KEY)).toBe(true)

      uncover()
      jest.setSystemTime(new Date(2026, 7, 18, 9, 31))
      await act(() => changeAppState('active'))
      expect(banner()).toBeTruthy()
      expect(storage.contains(KEY)).toBe(false)
    })

    it('waits while Home cannot show it', async () => {
      jest.mocked(getFavoriteCategories).mockRejectedValue(new Error('disk I/O error'))
      await renderHome([expense(1, 1000, EARLIER)])
      expect(storage.contains(KEY)).toBe(true)
    })

    it('shows at once when the save fails with Rose open already', async () => {
      await act(async () => forgetUnsaved('a'))
      await renderHome([expense(1, 1000, EARLIER)])
      expect(banner()).toBeNull()
      await act(async () => noteUnsaved({ receipt: 'a', merchant: 'Book Nook', amount: 640 }))
      expect(banner()).toBeTruthy()
    })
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

  describe('getting started', () => {
    let stopMeasuring: () => void

    beforeEach(() => {
      storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, false)
      setProgress(0, 0)
      stopMeasuring = answerMeasure({
        'home-tour': { x: 0, y: 0, width: 412, height: 915 },
        'home-add': { x: 332, y: 807, width: 60, height: 60 },
      })
    })

    afterEach(() => stopMeasuring())

    function setProgress(formats: number, expenses: number) {
      jest.mocked(countReviewedFormats).mockResolvedValue(formats)
      jest.mocked(countExpensesAdded).mockResolvedValue(expenses)
    }

    const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))

    it('shows a new user both tasks, and follows them as they are done', async () => {
      await renderHome([])
      expect(screen.getByText('0/2 reviewed')).toBeTruthy()
      expect(screen.getByText('0/2 added')).toBeTruthy()

      setProgress(0, 2)
      await act(async () => invalidateExpenseQueries(queryClient))
      await act(() => jest.advanceTimersByTimeAsync(10))

      expect(screen.getByText('1 of 2 done')).toBeTruthy()
      expect(screen.getByLabelText('Add 2 expenses, Done')).toBeTruthy()
    })

    it('opens Message formats with its tip on Start', async () => {
      await renderHome([])
      await press('getting-started-formats-start')

      expect(useTourStore.getState().tip).toBe('formats')
      expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/patterns')
      expect(screen.queryByTestId('home-tour')).toBeNull()
    })

    it('points at the add button on the other Start; a tap on it opens the add sheet', async () => {
      await renderHome([])
      await press('getting-started-expenses-start')
      expect(screen.getByTestId('home-tour-tip')).toBeTruthy()

      await press('home-tour-anchor')

      expect(screen.queryByTestId('home-tour')).toBeNull()
      expect(screen.getByText('Type it in')).toBeTruthy()
    })

    it.each(['home-tour-tip-next', 'home-tour-tip-skip'])('keeps the card after %s', async (button) => {
      await renderHome([])
      await press('getting-started-expenses-start')
      await press(button)

      expect(screen.queryByTestId('home-tour')).toBeNull()
      expect(screen.getByTestId('getting-started')).toBeTruthy()
    })

    it('does not show its tip while another screen is on top', async () => {
      mockIsFocused = false
      await renderHome([])
      await press('getting-started-expenses-start')

      expect(screen.queryByTestId('home-tour')).toBeNull()
    })

    it('goes with Skip tour, and does not come back by itself', async () => {
      await renderHome([])
      await press('getting-started-skip')
      expect(screen.queryByTestId('getting-started')).toBeNull()

      await screen.unmount()
      await renderHome([])
      expect(screen.queryByTestId('getting-started')).toBeNull()
    })

    it('says All done, and Close removes it for good', async () => {
      setProgress(2, 2)
      await renderHome([])
      expect(screen.getByText('All done!')).toBeTruthy()

      await press('getting-started-close')

      expect(screen.queryByTestId('getting-started')).toBeNull()
      expect(storage.getBoolean(MMKV_KEYS.APP.GETTING_STARTED_SEEN)).toBe(true)
    })

    it('comes back on an open Home after "Show the tour again", counting from then', async () => {
      storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, true)
      await renderHome([])
      expect(screen.queryByTestId('getting-started')).toBeNull()

      await act(async () => restartGettingStarted())
      await act(() => jest.advanceTimersByTimeAsync(10))

      expect(screen.getByTestId('getting-started')).toBeTruthy()
      expect(countReviewedFormats).toHaveBeenLastCalledWith(new Date(Date.now() - 10))
    })
  })
})
