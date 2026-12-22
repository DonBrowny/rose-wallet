import { EXPENSES_BY_MONTH_QUERY_KEY } from '@/hooks/use-get-expenses-by-month'
import { RECENT_EXPENSES_QUERY_KEY } from '@/hooks/use-get-recent-expenses'
import { categories, PATTERN_STATUS, patterns, smsMessages, transactions } from '@/db/schema'
import * as categoriesRepository from '@/services/database/categories-repository'
import * as categoryEdits from '@/services/database/category-edits-repository'
import * as merchantCategoryGroups from '@/services/database/merchant-category-groups-repository'
import { fetchExpensesByMonth } from '@/services/database/transactions-repository'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SMSService } from '@/services/sms-parsing/sms-service'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { settle } from '@/test-utils/settle'
import { layOutCard } from '@/test-utils/swipe'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { SheetHost } from '@/ui/organisms/bottom-sheet/sheet-host'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { SMSMessage } from 'rose-sms-reader'
import { SmsReviewScreen } from './sms-review-screen'

// The whole review on a real database: only reading the phone's inbox is replaced.
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('@/services/sms-parsing/sms-service', () => ({ SMSService: { getTransactionalSMS: jest.fn() } }))
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

let local: LocalSqliteDb
let dbFile: string
let inbox: SMSMessage[]
let queryClient: QueryClient

// Synthetic messages only.
const upi = (amount: string, merchant: string) =>
  `Rs.${amount} debited from a/c **1234 on 15-08-26 to VPA ${merchant} UPI Ref 98765432${amount.slice(0, 4)}. Avl Bal Rs.3,750.25`
const CREDIT =
  'Rs.9000.00 credited to a/c **1234 on 15-08-26 by VPA friend@upi UPI Ref 987654329000. Avl Bal Rs.12,750.25'

function arrive(body: string, minutesAgo: number) {
  inbox.push({
    id: String(inbox.length),
    body,
    address: 'AD-HDFCBK-S',
    date: Date.now() - minutesAgo * 60_000,
    read: true,
    type: 1,
  })
}

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(async () => {
  jest.clearAllMocks()
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Bills' }, { name: 'Other' }])
  inbox = []
  setAccess(true)
  jest.mocked(SMSService.getTransactionalSMS).mockImplementation(async ({ startTimestamp, endTimestamp }) => {
    const sms = inbox.filter(({ date }) => date >= startTimestamp && date <= endTimestamp)
    return { success: true, sms, totalSMSRead: sms.length, filteredSMSCount: sms.length, errors: [] }
  })
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
  jest.restoreAllMocks()
})

async function renderScreen() {
  await render(
    <QueryClientProvider client={queryClient}>
      <SheetHost>
        <SmsReviewScreen />
      </SheetHost>
      <ToastHost />
    </QueryClientProvider>,
    { wrapper: GestureHandlerRootView }
  )
  await settle()
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const left = () => screen.getByTestId('review-count').children.join('')
const statuses = async () =>
  (await local.db.select().from(smsMessages).orderBy(smsMessages.dateTime)).map(({ matchStatus }) => matchStatus)
const spent = async () => {
  const now = new Date()
  const expenses = await fetchExpensesByMonth(local.db, now.getFullYear(), now.getMonth())
  return expenses.map(({ amount, categoryName }) => [amount, categoryName])
}

// What Home shows: the month's totals and the recent expenses.
const HOME_QUERIES = [[EXPENSES_BY_MONTH_QUERY_KEY, 2026, 7], RECENT_EXPENSES_QUERY_KEY]
const fillHome = () => HOME_QUERIES.forEach((key) => queryClient.setQueryData(key, []))
const isHomeStale = () => HOME_QUERIES.map((key) => queryClient.getQueryState(key)?.isInvalidated)

/** Taps Skip or Add, and waits until this many are left. */
async function review(button: 'Skip' | 'Add', then: number) {
  await layOutCard('review-card')
  await press(button)
  await waitFor(() => expect(left()).toBe(`${then} left`))
  await settle()
}

it('shows the newest spend first, and leaves money in out of the queue', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 3)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  arrive(CREDIT, 2)
  await renderScreen()

  expect(left()).toBe('2 left')
  expect(screen.getByText('₹480')).toBeTruthy()
  expect(await statuses()).toEqual(['unmatched', 'unmatched', 'unmatched'])
})

it('adds a spend with the category picked, and takes it out of the ledger again on Undo', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  await renderScreen()
  await press('Bills')
  await review('Add', 1)

  expect(await spent()).toEqual([[480, 'Bills']])
  expect(await statuses()).toEqual(['unmatched', 'matched'])
  expect(screen.getByText('₹250')).toBeTruthy()

  fillHome()
  await press('Undo')
  await settle()
  expect(isHomeStale()).toEqual([true, true])
  expect(left()).toBe('2 left')
  expect(screen.getByText('₹480')).toBeTruthy()
  expect(await local.db.select().from(transactions)).toEqual([])
  expect(await statuses()).toEqual(['unmatched', 'unmatched'])
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()

  // The same spend can be added again.
  await review('Add', 1)
  expect(await spent()).toEqual([[480, 'Bills']])
})

it('skips a spend, and brings it back on Undo, also when it was the last', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  await renderScreen()
  await review('Skip', 0)

  expect(screen.getByText('Queue clear')).toBeTruthy()
  expect(await statuses()).toEqual(['ignored'])
  expect(await spent()).toEqual([])

  await press('Undo')
  await settle()
  expect(left()).toBe('1 left')
  expect(await statuses()).toEqual(['unmatched'])
})

it('goes back one step only', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  await renderScreen()
  await review('Add', 1)
  await review('Skip', 0)

  await press('Undo')
  await settle()
  expect(left()).toBe('1 left')
  expect(await spent()).toEqual([[480, 'Other']])
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

it('files the next spend of a merchant as the last one', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'swiggy@icici'), 1)
  await renderScreen()
  expect(screen.getByRole('button', { name: 'Other' })).toBeSelected()
  await press('Food')
  // A slow read of the merchants' categories, so that a card shown before it ends would show the old one.
  const read = merchantCategoryGroups.getCategoryIdsByMerchantName
  jest
    .spyOn(merchantCategoryGroups, 'getCategoryIdsByMerchantName')
    .mockImplementation(async (db) => (await new Promise((resolve) => setTimeout(resolve, 100)), read(db)))
  await layOutCard('review-card')
  await press('Add')
  // From the first moment it shows: a swipe right away files it there too.
  await waitFor(() => expect(left()).toBe('1 left'), { interval: 1 })
  expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
})

it('keeps the chips of a card in place, past 12 categories, from the first moment it shows', async () => {
  const shops = await local.db
    .insert(categories)
    .values(Array.from({ length: 10 }, (_, index) => ({ name: `Shop ${index}` })))
    .returning()
  const usedAt = (index: number, day: number) => {
    const at = new Date(2026, 0, day)
    return {
      amount: 90,
      type: 'debit' as const,
      source: 'manual' as const,
      categoryId: shops[index].id,
      occurredAt: at,
      updatedAt: at,
    }
  }
  await local.db.insert(transactions).values([usedAt(5, 1), usedAt(7, 2)])
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  // A slow read of when each category was used, so that it ends after the card shows, unless the card waits for it.
  const read = categoryEdits.getCategoryUsage
  jest
    .spyOn(categoryEdits, 'getCategoryUsage')
    .mockImplementation(async () => (await new Promise((resolve) => setTimeout(resolve, 100)), read()))
  const chips = () =>
    screen.getAllByTestId(/^review-category-\d+$/).map(({ props }) => props.accessibilityLabel as string)
  await renderScreen()
  await waitFor(() => expect(left()).toBe('2 left'), { interval: 1 })
  // The first card too: Other, chosen, then the two used last.
  expect(chips()).toEqual(['Other', 'Shop 7', 'Shop 5', 'Food'])

  await press('Search or add a category')
  await fireEvent.changeText(screen.getByTestId('review-category-find-input'), 'Shop 9')
  await fireEvent.press(screen.getByRole('radio', { name: /^Shop 9,/ }))
  await layOutCard('review-card')
  await press('Add')
  await waitFor(() => expect(left()).toBe('1 left'), { interval: 1 })
  const atFirst = chips()
  expect(atFirst).toContain('Shop 9')

  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 150)))
  expect(chips()).toEqual(atFirst)
})

it.each([
  ['the categories', () => jest.spyOn(categoriesRepository, 'getAllCategories')],
  ['the last uses', () => jest.spyOn(categoryEdits, 'getCategoryUsage')],
  ['the merchants’ categories', () => jest.spyOn(merchantCategoryGroups, 'getCategoryIdsByMerchantName')],
])('keeps the cards while %s, never read yet, fail to load again', async (_, spyOnRead) => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  spyOnRead().mockImplementation(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
    throw new Error('disk I/O error')
  })
  await renderScreen()
  await waitFor(() => expect(left()).toBe('2 left'), { interval: 1 })

  let sawLoading = false
  await layOutCard('review-card')
  await press('Add')
  // From Add to the next card, the loading state never shows.
  await waitFor(
    () => {
      if (screen.queryByTestId('review-loading')) sawLoading = true
      expect(left()).toBe('1 left')
    },
    { interval: 1 }
  )
  expect(sawLoading).toBe(false)
})

it('takes back from the list with the toast, to where it was, until the screen closes', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  await renderScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))

  await press(/^Skip .*250/)
  await settle()
  expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(1)
  expect(screen.getByText(/^Skipped /)).toBeTruthy()

  await press('Undo')
  await settle()
  const amounts = screen.getAllByRole('button', { name: /^Add / }).map((add) => add.props.accessibilityLabel)
  expect(amounts).toEqual([expect.stringContaining('₹480'), expect.stringContaining('₹250')])
  expect(await statuses()).toEqual(['unmatched', 'unmatched'])

  await press(/^Add .*480/)
  await settle()
  expect(await spent()).toEqual([[480, 'Other']])
  await screen.rerender(
    <QueryClientProvider client={queryClient}>
      <SheetHost>{null}</SheetHost>
      <ToastHost />
    </QueryClientProvider>
  )
  expect(screen.queryByText('Undo')).toBeNull()
})

it('asks whether a spend like one in the ledger is the same, and gives that one its values back on Undo', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 0)
  await local.db
    .insert(transactions)
    .values({ amount: 250, type: 'debit', occurredAt: new Date(), source: 'manual', description: 'lunch' })
  const before = await local.db.select().from(transactions)
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _text, buttons) => {
    buttons?.find(({ text }) => text === 'Same')?.onPress?.()
  })
  await renderScreen()
  await review('Add', 0)

  expect(alert.mock.calls[0][0]).toBe('Already recorded?')
  expect(await local.db.select().from(transactions)).toEqual([expect.objectContaining({ id: before[0].id, smsId: 1 })])

  await press('Undo')
  await settle()
  expect(await local.db.select().from(transactions)).toEqual(before)
})

it('brings the card back when the spend cannot be saved, and says so without the error', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  arrive(upi('250.00', 'swiggy@icici'), 1)
  await renderScreen()
  jest.spyOn(local.db, 'transaction').mockRejectedValue(new Error('disk I/O error'))

  await layOutCard('review-card')
  await press('Add')
  await waitFor(() => expect(screen.getByText('Couldn’t add the expense')).toBeTruthy())
  expect(left()).toBe('1 left')
  expect(screen.queryByText(/disk/)).toBeNull()
})

it('leads to the message formats and home', async () => {
  await local.db.insert(patterns).values([
    { name: 'a', groupingPattern: 'a', extractionPattern: 'a', type: 'debit', status: PATTERN_STATUS.NeedsReview },
    { name: 'b', groupingPattern: 'b', extractionPattern: 'b', type: 'debit', status: PATTERN_STATUS.Approved },
  ])
  await renderScreen()

  await press('Message formats, 1 of 2 formats still needs your review')
  expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/patterns')
  await press('Back to home')
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
  await press('Back')
  expect(mockRouter.back).toHaveBeenCalledTimes(1)
})

it('explains that SMS access is off, never asks by itself, and reads once it is allowed', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 1)
  setAccess(false)
  jest.mocked(allowSmsAccess).mockImplementation(async () => {
    setAccess(true)
    return true
  })
  await renderScreen()

  expect(screen.getByText('SMS access is off')).toBeTruthy()
  expect(allowSmsAccess).not.toHaveBeenCalled()
  expect(SMSService.getTransactionalSMS).not.toHaveBeenCalled()

  await press('Allow SMS access')
  await settle()
  expect(left()).toBe('1 left')
})

it('shows an error of its own when the messages cannot be read, and tries again', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 1)
  jest.mocked(SMSService.getTransactionalSMS).mockRejectedValue(new Error('content resolver died'))
  await renderScreen()
  expect(screen.getByText('Something went wrong')).toBeTruthy()
  expect(screen.queryByText(/resolver/)).toBeNull()

  const inboxRead = { success: true, sms: inbox, totalSMSRead: 1, filteredSMSCount: 1, errors: [] }
  jest.mocked(SMSService.getTransactionalSMS).mockResolvedValue(inboxRead)
  await press('Try again')
  await settle()
  expect(left()).toBe('1 left')
})
