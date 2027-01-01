import { ALL_CATEGORIES_QUERY_KEY } from '@/hooks/use-categories'
import { changeAddingReceipts } from '@/hooks/use-expense-receipts'
import { EXPENSES_BY_MONTH_QUERY_KEY } from '@/hooks/use-get-expenses-by-month'
import { invalidateExpenseQueries } from '@/hooks/invalidate-expense-queries'
import { invalidateFormatQueries } from '@/hooks/use-message-formats'
import { useScanMessages } from '@/hooks/use-scan-messages'
import { SKIPPED_SPENDS_QUERY_KEY } from '@/hooks/use-skipped-spends'
import { SMS_TRANSACTIONS_QUERY_KEY } from '@/hooks/use-sms-transactions'
import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import { RECENT_EXPENSES_QUERY_KEY } from '@/hooks/use-get-recent-expenses'
import {
  categories,
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups as merchantLinks,
  merchants,
  PATTERN_STATUS,
  patterns,
  screenshots,
  smsMessages,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import * as categoriesRepository from '@/services/database/categories-repository'
import * as categoryEdits from '@/services/database/category-edits-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
import * as saves from '@/services/database/save-expense'
import * as smsRepository from '@/services/database/sms-messages-repository'
import { returnSmsToReview } from '@/services/database/sms-messages-repository'
import { deleteTransaction, fetchExpensesByMonth } from '@/services/database/transactions-repository'
import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { fetchSkippedSpends, type QueuedSpend } from '@/services/sms-parsing/review-queue'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SMSService } from '@/services/sms-parsing/sms-service'
import * as knownMerchants from '@/services/transaction-ingest/known-merchants'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, phonePath, resetPhone } from '@/test-utils/phone-files'
import { settle } from '@/test-utils/settle'
import { drag, layOutCard } from '@/test-utils/swipe'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { SheetHost } from '@/ui/organisms/bottom-sheet/sheet-host'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { eq, isNotNull } from 'drizzle-orm'
import * as fs from 'fs'
import { useState, type ReactNode } from 'react'
import { AccessibilityInfo, AppState, BackHandler, Pressable, StyleSheet, type AppStateStatus } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { SMSMessage } from 'rose-sms-reader'
import { SmsReviewScreen } from './sms-review-screen'

// The whole review on a real database: only reading the phone's inbox is replaced.
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }
let changeAppState: (state: AppStateStatus) => void
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/sms-parsing/sms-service', () => ({ SMSService: { getTransactionalSMS: jest.fn() } }))
jest.mock('@/services/sms-parsing/allow-sms-access')
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
let mockRemindersOn = true
jest.mock('@/utils/reminder/scan-reminders-on', () => ({
  get SCAN_REMINDERS_ON() {
    return mockRemindersOn
  },
}))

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

const UNREAD = {
  success: false,
  sms: [],
  totalSMSRead: 0,
  filteredSMSCount: 0,
  errors: ['Failed to read SMS: content resolver died'],
}

/** The phone gives its messages, by date, as the native reader does. */
function readInbox() {
  jest.mocked(SMSService.getTransactionalSMS).mockImplementation(async ({ startTimestamp, endTimestamp }) => {
    const sms = inbox.filter(({ date }) => date >= startTimestamp && date <= endTimestamp)
    return { success: true, sms, totalSMSRead: sms.length, filteredSMSCount: sms.length, errors: [] }
  })
}

function failReads() {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.mocked(SMSService.getTransactionalSMS).mockResolvedValue(UNREAD)
}

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(async () => {
  jest.clearAllMocks()
  mockRemindersOn = true
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Bills' }, { name: 'Other' }])
  inbox = []
  setAccess(true)
  readInbox()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeAppState = listener
    return { remove: jest.fn() }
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

/** The review, as "Scan SMS" on another screen opens it. */
function OpenedByScan() {
  const scan = useScanMessages()
  const [isOpen, setIsOpen] = useState(false)
  if (isOpen) return <SmsReviewScreen />
  return (
    <Pressable
      testID='scan'
      onPress={() => {
        scan()
        setIsOpen(true)
      }}
    />
  )
}

function renderApp(content: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SheetHost>{content}</SheetHost>
      <ToastHost />
    </QueryClientProvider>,
    { wrapper: GestureHandlerRootView }
  )
}

async function renderScreen() {
  await renderApp(<OpenedByScan />)
  await fireEvent.press(screen.getByTestId('scan'))
  await settle()
}

/** Every expense gets a screenshot. Resolves to a look at the files that are left. */
async function giveScreenshots() {
  resetPhone()
  fs.mkdirSync(phonePath('no_backup', 'screenshots'))
  for (const { id } of await local.db.select().from(transactions)) {
    const file = `of-${id}`
    const box = { x: 0, y: 0, width: 1, height: 1 }
    fs.writeFileSync(phonePath('no_backup', 'screenshots', file), 'encrypted')
    await local.db
      .insert(screenshots)
      .values({ transactionId: id, file, width: 1, height: 1, crop: box, marks: {}, reading: '', app: 'gpay' })
  }
  expect(phoneFiles()).not.toEqual([])
  return phoneFiles
}

/** Files a merchant under a category, as adding an expense of it does. */
async function fileUnder(merchant: string, category: string) {
  const [{ id: merchantId }] = await local.db.insert(merchants).values({ name: merchant }).returning()
  const [{ id: categoryId }] = await local.db.select().from(categories).where(eq(categories.name, category))
  await local.db.insert(merchantLinks).values({ merchantId, categoryId })
}

/** Ten more categories, so that the chips are the recent ones, with Shop 7 used last and Shop 5 before it. */
async function addShops() {
  const shops = await local.db
    .insert(categories)
    .values(Array.from({ length: 10 }, (_, index) => ({ name: `Shop ${index}` })))
    .returning()
  const used = [shops[5], shops[7]].map(({ id }, index) => {
    const at = new Date(2026, 0, index + 1)
    return {
      amount: 90,
      type: 'debit' as const,
      source: 'manual' as const,
      categoryId: id,
      occurredAt: at,
      updatedAt: at,
    }
  })
  await local.db.insert(transactions).values(used)
}

const chips = () =>
  screen.getAllByTestId(/^review-category-\d+$/).map(({ props }) => props.accessibilityLabel as string)

// The three reads a card waits for, to make slow or to break.
const { getAllCategories } = categoriesRepository
const { getCategoryUsage } = categoryEdits
const { loadKnownMerchants } = knownMerchants
const { findExpenseToAskAbout, saveExpense } = saves
const spyOnCategories = () => jest.spyOn(categoriesRepository, 'getAllCategories')
const spyOnUsage = () => jest.spyOn(categoryEdits, 'getCategoryUsage')
const spyOnMerchants = () => jest.spyOn(knownMerchants, 'loadKnownMerchants')
/** Holds a read back until the test lets it end. */
function held() {
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  return { wait, release: () => act(async () => release()) }
}
const later = (ms = 100) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const slowCategories = () => spyOnCategories().mockImplementation(async () => (await later(), getAllCategories()))
const slowUsage = () => spyOnUsage().mockImplementation(async () => (await later(), getCategoryUsage()))
const slowMerchants = () => spyOnMerchants().mockImplementation(async (db) => (await later(), loadKnownMerchants(db)))
const broken = async () => {
  await later(20)
  throw new Error('disk I/O error')
}

/** The review cannot read the merchants. Saving, which looks them up itself, still can. */
function breakMerchants() {
  let saving = false
  jest.spyOn(saves, 'findExpenseToAskAbout').mockImplementation(async (...args) => {
    saving = true
    return findExpenseToAskAbout(...args).finally(() => (saving = false))
  })
  jest.spyOn(saves, 'saveExpense').mockImplementation(async (...args) => {
    saving = true
    return saveExpense(...args).finally(() => (saving = false))
  })
  spyOnMerchants().mockImplementation((db) => (saving ? loadKnownMerchants(db) : broken()))
}

/** Waits for the first moment a card shows. */
const cardShows = () => waitFor(() => expect(screen.getByTestId('review-card')).toBeTruthy(), { interval: 1 })
const errorShows = () => waitFor(() => expect(screen.getByText('Something went wrong')).toBeTruthy())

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
  const files = await giveScreenshots()
  await press('Undo')
  await settle()
  expect(files()).toEqual([])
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

it('names on the card the category a spend is filed under, and follows the chips at once', async () => {
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  await renderScreen()
  const named = () => screen.getByTestId('review-top-category-name')
  expect(named()).toHaveTextContent('Other')
  await press('Bills')
  expect(named()).toHaveTextContent('Bills')
  await press('Food')
  expect(named()).toHaveTextContent('Food')
  await review('Add', 0)
  expect(await spent()).toEqual([[480, 'Food']])
})

it('skips a spend, and brings it back on Undo, also when it was the last', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  await renderScreen()
  await review('Skip', 0)

  expect(screen.getByText('Queue clear')).toBeTruthy()
  expect(await statuses()).toEqual(['skipped'])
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
  slowMerchants()
  await layOutCard('review-card')
  await press('Add')
  // From the first moment it shows: a swipe right away files it there too.
  await waitFor(() => expect(left()).toBe('1 left'), { interval: 1 })
  expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
})

it('keeps the chips of a card in place, past 12 categories, from the first moment it shows', async () => {
  await addShops()
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  // It ends after the card shows, unless the card waits for it.
  slowUsage()
  await renderScreen()
  await cardShows()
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

  await act(() => later(150))
  expect(chips()).toEqual(atFirst)
})

describe('the reads a card waits for', () => {
  beforeEach(async () => {
    await fileUnder('swiggy@icici', 'Food')
    arrive(upi('250.00', 'swiggy@icici'), 1)
  })

  // Held, not slow: on a busy machine a slow read could end before the first check.
  it.each([
    ['categories', (wait: Promise<void>) => spyOnCategories().mockImplementation(() => wait.then(getAllCategories))],
    [
      'merchants',
      (wait: Promise<void>) => spyOnMerchants().mockImplementation((db) => wait.then(() => loadKnownMerchants(db))),
    ],
  ])('shows no card before the %s are read', async (_, hold) => {
    const { wait, release } = held()
    hold(wait)
    await renderScreen()
    expect(screen.getByTestId('review-loading')).toBeTruthy()

    await release()
    await cardShows()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
  })

  it.each([
    ['categories', () => spyOnCategories().mockImplementation(broken), slowCategories, errorShows],
    ['merchants', breakMerchants, slowMerchants, cardShows],
  ])('waits for the %s again when it opens after a visit where they failed', async (_, breakRead, slow, ends) => {
    breakRead()
    await renderScreen()
    await ends()
    await screen.unmount()

    slow()
    await renderScreen()
    await cardShows()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
    await review('Add', 0)
    expect(await spent()).toEqual([[250, 'Food']])
  })

  it('waits for the last uses again when it opens after a visit where they failed', async () => {
    await addShops()
    spyOnUsage().mockImplementation(broken)
    await renderScreen()
    await cardShows()
    await screen.unmount()

    slowUsage()
    await renderScreen()
    await cardShows()
    // Food, chosen, is among the four already, so it keeps its place.
    expect(chips()).toEqual(['Shop 7', 'Shop 5', 'Food', 'Bills'])
  })

  it('opens on what an earlier visit read, though the categories and last uses are not read again', async () => {
    queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity, staleTime: Infinity } })
    await renderScreen()
    await cardShows()
    await screen.unmount()

    const reads = [spyOnCategories(), spyOnUsage()]
    await renderScreen()
    await cardShows()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
    reads.forEach((read) => expect(read).not.toHaveBeenCalled())
  })

  it('shows the error and no card when the categories cannot be read, until Try again reads them', async () => {
    spyOnCategories().mockImplementation(broken)
    await renderScreen()
    await errorShows()
    expect(screen.queryByTestId('review-card')).toBeNull()
    expect(screen.queryByText(/disk/)).toBeNull()

    // It fails again: the error again, not an endless wait.
    await press('Try again')
    await act(() => later(50))
    await errorShows()

    // It works, after a while: no card before the list is there. The messages were read already.
    const { wait, release } = held()
    spyOnCategories().mockImplementation(() => wait.then(getAllCategories))
    const messageReads = jest.mocked(SMSService.getTransactionalSMS).mock.calls.length
    await press('Try again')
    await settle()
    expect(screen.queryByTestId('review-card')).toBeNull()
    await release()
    await cardShows()
    expect(SMSService.getTransactionalSMS).toHaveBeenCalledTimes(messageReads)
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()

    // Never saved under Other, and the merchant stays under Food.
    await review('Add', 0)
    expect(await spent()).toEqual([[250, 'Food']])
    expect([...(await getMerchantCategoryIds(local.db)).values()]).toEqual([1])
  })

  it('keeps the cards and their categories when the category list fails to load again', async () => {
    arrive(upi('480.00', 'bluetokai@hdfc'), 0)
    // In place before the screen renders: the query keeps the function it was given then.
    const read = spyOnCategories().mockImplementationOnce(getAllCategories).mockImplementation(broken)
    await renderScreen()
    expect(read).toHaveBeenCalledTimes(1)
    await review('Add', 1)
    await act(() => later(50))

    expect(read).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryState(ALL_CATEGORIES_QUERY_KEY)?.status).toBe('error')
    expect(screen.queryByText('Something went wrong')).toBeNull()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
  })
})

it.each([
  ['the last uses', () => spyOnUsage().mockImplementation(broken)],
  ['the merchants', breakMerchants],
])('keeps the cards while %s, never read yet, fail to load again', async (_, breakRead) => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  breakRead()
  await renderScreen()
  await cardShows()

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
  expect(screen.getByText('Skipped swiggy@icici')).toBeTruthy()

  await press('Undo')
  await settle()
  const amounts = screen.getAllByRole('button', { name: /^Add / }).map((add) => add.props.accessibilityLabel)
  expect(amounts).toEqual([expect.stringContaining('₹480'), expect.stringContaining('₹250')])
  expect(await statuses()).toEqual(['unmatched', 'unmatched'])

  await act(() => later(TAP_PAUSE))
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

describe('what TalkBack hears in the cards', () => {
  let said: string[]
  const heard = () => said.splice(0)
  const region = () => screen.getByTestId('toast-host').props.accessibilityLiveRegion

  beforeEach(async () => {
    said = []
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation((text) => said.push(text))
    arrive(upi('250.50', 'swiggy@icici'), 3)
    arrive(upi('99.00', 'demochai@upi'), 2)
    arrive(upi('480.00', 'bluetokai@hdfc'), 1)
    await renderScreen()
    heard()
  })

  it('is one announcement for each Add, Skip and Undo, also at the end', async () => {
    await review('Add', 2)
    expect(heard()).toEqual(['demochai@upi, ₹99. 2 left'])
    await review('Skip', 1)
    expect(heard()).toEqual(['swiggy@icici, ₹250.50. 1 left'])
    await press('Undo')
    await settle()
    expect(heard()).toEqual(['demochai@upi, ₹99. 2 left'])
    await review('Skip', 1)
    await review('Skip', 0)
    heard()
    await press('Undo')
    await settle()
    expect(heard()).toEqual(['swiggy@icici, ₹250.50. 1 left'])
    await review('Skip', 0)
    expect(heard()).toEqual(['Queue clear. Nothing left to review.'])
  })

  it('is nothing for a category, for the other view, and for an Add that failed, which the toast tells', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await press('Bills')
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Card view' }))
    jest.spyOn(local.db, 'transaction').mockRejectedValue(new Error('disk I/O error'))
    await layOutCard('review-card')
    await press('Add')
    await waitFor(() => expect(screen.getByText('Couldn’t add the expense')).toBeTruthy())
    await settle()
    expect(region()).toBe('polite')
    expect(heard()).toEqual([])
  })

  it('is nothing more in the list, where the toast tells it', async () => {
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await press(/^Skip .*480/)
    await settle()
    expect(heard()).toEqual([])
    expect(region()).toBe('polite')
  })
})

describe('a spend that may be recorded already', () => {
  const REFERENCE = '412345678901'
  // The library's mock draws the sheet in the screen, which is hidden from TalkBack while it is open.
  const HIDDEN = { includeHiddenElements: true }
  const isAsked = () => screen.queryByTestId('same-expense-sheet', HIDDEN) !== null
  const line = () => screen.getByTestId('same-expense-line', HIDDEN).children.join('')
  const pause = () => act(() => later(TAP_PAUSE))
  const answer = async (name: string) => {
    await pause()
    await fireEvent.press(screen.getByRole('button', { name, ...HIDDEN }))
    await settle()
  }
  const ledger = async () => ({
    transactions: await local.db.select().from(transactions),
    merchants: await local.db.select().from(merchants),
    aliases: await local.db.select().from(merchantAliases),
    links: await local.db.select().from(merchantLinks),
    categories: await local.db.select().from(categories),
    statuses: await statuses(),
  })
  const cardAt = () => {
    const [{ translateX }] = StyleSheet.flatten(screen.getByTestId('review-card', HIDDEN).props.style).transform
    return translateX
  }
  /** Taps Add, or swipes, and waits for the sheet. */
  async function askBy(way: 'button' | 'swipe') {
    // Not right after the sheet closed over the buttons.
    await pause()
    await layOutCard('review-card')
    if (way === 'button') await press('Add')
    else await drag('review-card', 200)
    await waitFor(() => expect(isAsked()).toBe(true))
    await settle()
  }
  const record = (more: Partial<NewTransaction> = {}) =>
    local.db.insert(transactions).values({
      amount: 250,
      type: 'debit',
      occurredAt: new Date(),
      source: 'manual',
      merchantId: 1,
      categoryId: 1,
      ...more,
    })
  const scrim = () => fireEvent.press(screen.getByTestId('same-expense-sheet-scrim', HIDDEN))

  beforeEach(async () => {
    await fileUnder('Lunch with Asha', 'Food')
    arrive(upi('250.00', 'swiggy@icici').replace(/Ref \d+/, `Ref ${REFERENCE}`), 1)
  })

  it.each(['button', 'swipe'] as const)(
    'asks with the card in its place, by the %s, and adds nothing yet',
    async (way) => {
      await record()
      await renderScreen()
      const before = await ledger()
      // A card is saved once it has left.
      const save = jest.spyOn(saves, 'saveExpense')
      await askBy(way)
      expect(save).not.toHaveBeenCalled()

      expect(screen.getByLabelText(/^This SMS: swiggy@icici, ₹250, /, HIDDEN)).toBeTruthy()
      expect(screen.getByLabelText(/^In Rose: Lunch with Asha, ₹250, .*Typed in$/, HIDDEN)).toBeTruthy()
      expect(line()).toBe('Same expense keeps “Lunch with Asha” under Food.')
      await act(() => later(400))
      expect(cardAt()).toBe(0)
      expect(await ledger()).toEqual(before)
    }
  )

  it('takes no answer from the second tap of a double tap on Add, and adds nothing right after it closed', async () => {
    await record()
    await renderScreen()
    const before = await ledger()
    await askBy('button')
    for (const name of ['Same expense', 'Add as new']) {
      await fireEvent.press(screen.getByRole('button', { name, ...HIDDEN }))
    }
    await settle()
    expect(isAsked()).toBe(true)
    expect(await ledger()).toEqual(before)

    await scrim()
    await press('Skip')
    await act(() => later(250))
    expect(await ledger()).toEqual(before)
    expect(left()).toBe('1 left')
  })

  it('cancels the Add when it is closed: a new category, merchant or name is not saved either', async () => {
    await record()
    await renderScreen()
    await press('Bills')
    const before = await ledger()
    for (const way of ['button', 'swipe', 'button'] as const) {
      await askBy(way)
      expect(line()).toBe('Same expense keeps “Lunch with Asha” and files it under Bills.')
      await scrim()
      await settle()
      expect(isAsked()).toBe(false)
      expect(left()).toBe('1 left')
      expect(await ledger()).toEqual(before)
    }
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    // The card can still be skipped.
    await act(() => later(400))
    await review('Skip', 0)
  })

  it('gives the recorded expense its values back on Undo after Same expense', async () => {
    await record({ merchantId: null, categoryId: null, description: 'lunch' })
    await renderScreen()
    const before = await local.db.select().from(transactions)
    await askBy('button')
    await answer('Same expense')

    expect(isAsked()).toBe(false)
    expect(left()).toBe('0 left')
    expect(screen.getByText('Already recorded')).toBeTruthy()
    expect(await local.db.select().from(transactions)).toMatchObject([{ id: before[0].id, smsId: 1 }])

    await press('Undo')
    await settle()
    expect(await local.db.select().from(transactions)).toEqual(before)
  })

  it('keeps the name and category the user typed, unless a category is picked here', async () => {
    await record()
    await renderScreen()
    expect(screen.getByRole('button', { name: 'Other' })).toBeSelected()
    await askBy('button')
    await answer('Same expense')
    expect(await local.db.select().from(transactions)).toMatchObject([{ merchantId: 1, categoryId: 1, smsId: 1 }])
    await press('Undo')
    await settle()

    await press('Bills')
    await askBy('button')
    await answer('Same expense')
    expect(await local.db.select().from(transactions)).toMatchObject([{ merchantId: 1, categoryId: 2, smsId: 1 }])
  })

  it('is a second expense after Add as new, once, however often it is tapped', async () => {
    await record()
    await renderScreen()
    await askBy('swipe')
    await pause()
    const add = screen.getByRole('button', { name: 'Add as new', ...HIDDEN })
    await fireEvent.press(add)
    await fireEvent.press(add)
    await settle()
    expect(await spent()).toHaveLength(2)
    expect(left()).toBe('0 left')
    // A new expense, as any other: the card says nothing more.
    expect(screen.queryByText('Already recorded')).toBeNull()
  })

  it('keeps the sheet when saving fails, to answer again', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(console, 'error').mockImplementation(() => {})
    await record()
    await renderScreen()
    await askBy('button')
    const before = await ledger()
    jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk I/O error'))
    await answer('Same expense')
    expect(screen.getByText('Couldn’t add the expense')).toBeTruthy()
    expect(isAsked()).toBe(true)
    expect(await ledger()).toEqual(before)

    await answer('Same expense')
    expect(left()).toBe('0 left')
  })

  it('is linked without a question when it is certain, and says that it was recorded', async () => {
    arrive(upi('90.00', 'demochai@upi'), 2)
    await renderScreen()
    // After the scan: one that was there before is linked by the scan itself.
    await record({ refNumber: REFERENCE })
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    await layOutCard('review-card')
    await press('Add')
    await waitFor(() => expect(left()).toBe('1 left'))
    await settle()
    expect(isAsked()).toBe(false)
    expect(screen.getByText('Already recorded')).toBeTruthy()
    // Said once and first, so that it is not taken for the next card.
    expect(announce.mock.calls.flat().filter((text) => /recorded|₹90/.test(text))).toEqual([
      'Already recorded. demochai@upi, ₹90. 1 left',
    ])
    expect(screen.getByTestId('toast-host').props.accessibilityLiveRegion).toBe('none')
    expect(await local.db.select().from(transactions)).toHaveLength(1)
  })

  describe('and was deleted', () => {
    // Certain by its reference, and asked about all the same.
    const deleted = { refNumber: REFERENCE, deletedAt: new Date() }

    it('stays deleted, says so, and comes back to the review on Undo', async () => {
      await record(deleted)
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
      await renderScreen()
      const before = await local.db.select().from(transactions)
      await layOutCard('review-card')
      await press('Add')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Leave it deleted', ...HIDDEN })).toBeTruthy())
      await settle()
      expect(screen.getByLabelText(/^Deleted in Rose: Lunch with Asha, ₹250, /, HIDDEN)).toBeTruthy()
      await answer('Leave it deleted')

      expect(screen.getByText('It stays deleted')).toBeTruthy()
      expect(announce).toHaveBeenLastCalledWith('It stays deleted. Queue clear. Nothing left to review.')
      expect(left()).toBe('0 left')
      expect(await spent()).toEqual([])
      await press('Undo')
      await settle()
      expect(left()).toBe('1 left')
      expect(await local.db.select().from(transactions)).toEqual(before)
    })

    it('is added as new when the user says so', async () => {
      await record(deleted)
      await renderScreen()
      await layOutCard('review-card')
      await press('Add')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Add as new', ...HIDDEN })).toBeTruthy())
      await settle()
      await answer('Add as new')
      expect(await spent()).toEqual([[250, 'Other']])
    })
  })

  it('asks from the list too, where the message has Undo', async () => {
    await record()
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    const before = await ledger()
    await press(/^Add .*₹250/)
    await settle()
    expect(isAsked()).toBe(true)
    await scrim()
    await settle()
    expect(await ledger()).toEqual(before)
    expect(screen.queryByText('Undo')).toBeNull()

    await pause()
    await press(/^Add .*₹250/)
    await settle()
    await answer('Same expense')
    expect(screen.getByText('Already recorded')).toBeTruthy()
    // The message's own, beside the one next to the count.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Undo' }).at(-1)!)
    await settle()
    expect((await ledger()).transactions).toEqual(before.transactions)
  })
})

describe('a merchant whose name is new, but looks like one Rose knows', () => {
  const ask = () => screen.queryByText('Same as Sunrise Dairy?')
  const card = (amount: string, merchant: string) =>
    `INR ${amount} spent on ICICI Bank Card XX0000 on 01-Dec-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
  const names = async () =>
    (await local.db.select().from(merchantAliases)).map(({ aliasKey, merchantId }) => [aliasKey, merchantId])
  const stored = async () => ({
    transactions: await local.db.select().from(transactions),
    merchants: await local.db.select().from(merchants),
    aliases: await names(),
    links: await local.db.select().from(merchantLinks),
  })

  beforeEach(async () => {
    await fileUnder('Sunrise Dairy', 'Food')
    arrive(card('90.00', 'SUNRISE DAIRY PV'), 3)
    arrive(card('480.00', 'SUNRISE DAIRY PV'), 1)
  })

  it('takes its name and category after Yes, for every spend with that name, and Undo takes it all back', async () => {
    const before = await stored()
    await renderScreen()
    expect(screen.getAllByText('SUNRISE DAIRY PV')).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Other' })).toBeSelected()
    expect(screen.getByTestId('review-top-category-name')).toHaveTextContent('Other')

    await press('Yes, same as Sunrise Dairy')
    expect(screen.getAllByText('Sunrise Dairy').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
    expect(screen.getByTestId('review-top-category-name')).toHaveTextContent('Food')
    // Nothing is saved yet: a skipped spend changes no merchant.
    expect(await stored()).toEqual(before)

    await review('Add', 1)
    expect(await stored()).toMatchObject({
      merchants: before.merchants,
      transactions: [{ merchantId: 1, categoryId: 1 }],
      aliases: [['sunrise dairy pv', 1]],
    })
    // The next one with that name is known: nothing to ask.
    expect(screen.queryByTestId('review-merchant')).toBeNull()
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()

    await press('Undo')
    await settle()
    expect(await stored()).toEqual(before)
    // The card is as it was before Add.
    expect(screen.getByRole('button', { name: 'Change, same as Sunrise Dairy' })).toBeTruthy()
    await press('Change, same as Sunrise Dairy')
    expect(ask()).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Other' })).toBeSelected()
  })

  it('keeps a category picked here after Yes', async () => {
    await renderScreen()
    await press('Bills')
    await press('Yes, same as Sunrise Dairy')
    expect(screen.getByRole('button', { name: 'Bills' })).toBeSelected()
  })

  it('is not asked about again after No, also when the spend is skipped or the review opens again', async () => {
    await renderScreen()
    await press('No, not Sunrise Dairy')
    await settle()
    expect(ask()).toBeNull()
    expect(await local.db.select().from(merchantAliasRejections)).toMatchObject([
      { aliasKey: 'sunrise dairy pv', merchantId: 1 },
    ])

    await review('Skip', 1)
    expect(ask()).toBeNull()
    await screen.unmount()
    await renderScreen()
    expect(ask()).toBeNull()

    await review('Add', 0)
    expect(await names()).toEqual([['sunrise dairy pv', 2]])
  })

  it.each(['Skip', 'Add'] as const)(
    'is asked about again after Undo of the %s of the card with the No',
    async (button) => {
      await renderScreen()
      const before = await stored()
      await press('No, not Sunrise Dairy')
      await settle()
      await review(button, 1)
      expect(ask()).toBeNull()

      await press('Undo')
      await settle()
      expect(ask()).toBeTruthy()
      expect(await stored()).toEqual(before)
      expect(await local.db.select().from(merchantAliasRejections)).toEqual([])
      // Yes works now, as if No was never said.
      await press('Yes, same as Sunrise Dairy')
      await review('Add', 1)
      expect(await names()).toEqual([['sunrise dairy pv', 1]])
    }
  )

  it('stays another merchant after Undo on another card: only the No given on that one is taken back', async () => {
    await fileUnder('Blue Tokai Coffee', 'Food')
    // Said in an earlier visit, about another name of the same merchant.
    await local.db.insert(merchantAliasRejections).values({ aliasKey: 'sunrise bakery', merchantId: 1 })
    arrive(card('700.00', 'BLUE TOKAI COFFEE RO'), 0)
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await fireEvent.press(screen.getAllByRole('button', { name: 'No, not Sunrise Dairy' })[0])
    await settle()
    // The question goes, and what is under it moves up: a tap counts once that can be seen.
    await act(() => later(TAP_PAUSE))
    await press('No, not Blue Tokai Coffee')
    await settle()
    await act(() => later(TAP_PAUSE))
    await press(/^Skip .*₹700/)
    await settle()
    await press('Undo')
    await settle()

    expect(ask()).toBeNull()
    expect(screen.getByText('Same as Blue Tokai Coffee?')).toBeTruthy()
    const kept = await local.db.select().from(merchantAliasRejections)
    expect(kept.map(({ aliasKey }) => aliasKey)).toEqual(['sunrise bakery', 'sunrise dairy pv'])
  })

  it('asks in the list too, under each spend with that name', async () => {
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    expect(screen.getAllByText('Same as Sunrise Dairy?')).toHaveLength(2)

    await fireEvent.press(screen.getAllByRole('button', { name: 'Yes, same as Sunrise Dairy' })[0])
    expect(screen.getAllByRole('button', { name: /^Add Sunrise Dairy,/ })).toHaveLength(2)
    await press(/^Add .*480/)
    await settle()
    expect(screen.getByText('Added Sunrise Dairy')).toBeTruthy()
    expect(await names()).toEqual([['sunrise dairy pv', 1]])
  })

  it('says so when a No cannot be saved, and keeps asking', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await renderScreen()
    jest.spyOn(local.db, 'insert').mockImplementation(() => {
      throw new Error('disk I/O error')
    })
    await press('No, not Sunrise Dairy')
    await waitFor(() => expect(screen.getByText('Couldn’t save your answer')).toBeTruthy())
    expect(ask()).toBeTruthy()
  })
})

it('shows another phone number at the same bank as itself, with no question and no category', async () => {
  await fileUnder('9876543210@ybl', 'Bills')
  arrive(upi('250.00', '9123456789@ybl'), 1)
  await renderScreen()

  expect(screen.getAllByText('9123456789@ybl')).not.toHaveLength(0)
  expect(screen.queryByText('9876543210@ybl')).toBeNull()
  expect(screen.getByRole('button', { name: 'Other' })).toBeSelected()
  expect(screen.queryByTestId('review-merchant')).toBeNull()
})

it('shows a merchant Rose knows by its own name, with its category', async () => {
  await fileUnder('Sunrise Dairy', 'Bills')
  await local.db.insert(merchantAliases).values({ aliasKey: 'sd foods', merchantId: 1 })
  arrive('INR 90.00 spent on ICICI Bank Card XX0000 on 01-Dec-26 at SD FOODS. Avl Lmt: INR 50,000.00.', 1)
  await renderScreen()

  expect(screen.getByText('Sunrise Dairy')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Bills' })).toBeSelected()
  expect(screen.queryByTestId('review-merchant')).toBeNull()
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

  await press('1 message format to review, Rose can then add spends by itself when sure')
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

it('says that it reads the messages after SMS access is allowed, never that the queue is clear', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 1)
  setAccess(false)
  jest.mocked(allowSmsAccess).mockImplementation(async () => {
    setAccess(true)
    return true
  })
  await renderScreen()

  let endRead = () => {}
  jest.mocked(SMSService.getTransactionalSMS).mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => (endRead = resolve))
    return { success: true, sms: inbox, totalSMSRead: 1, filteredSMSCount: 1, errors: [] }
  })
  await press('Allow SMS access')
  await settle()
  expect(screen.queryByText('Queue clear')).toBeNull()
  expect(screen.getByTestId('review-loading')).toBeTruthy()

  await act(async () => endRead())
  await cardShows()
  expect(left()).toBe('1 left')
})

it('shows an error of its own when the messages cannot be read, and tries again', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 1)
  failReads()
  await renderScreen()
  expect(screen.getByText('Something went wrong')).toBeTruthy()
  expect(screen.queryByText(/resolver/)).toBeNull()

  // It fails again: it says that it reads, and then the error again.
  let endRead = () => {}
  jest.mocked(SMSService.getTransactionalSMS).mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => (endRead = resolve))
    return UNREAD
  })
  await press('Try again')
  await settle()
  expect(screen.getByTestId('review-loading')).toBeTruthy()
  await act(async () => endRead())
  await errorShows()

  readInbox()
  await press('Try again')
  await settle()
  expect(left()).toBe('1 left')
})

it('has the waiting spends reviewed when new messages cannot be read, and says so after the last one', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 2)
  await renderScreen()
  await screen.unmount()
  arrive(upi('480.00', 'bluetokai@hdfc'), 1)
  failReads()

  await renderScreen()
  expect(left()).toBe('1 left')
  expect(screen.queryByText('Something went wrong')).toBeNull()

  await review('Skip', 0)
  expect(screen.getByText('Something went wrong')).toBeTruthy()
  expect(screen.queryByText('Queue clear')).toBeNull()
  expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()

  readInbox()
  await press('Try again')
  await settle()
  expect(screen.getByText('₹480')).toBeTruthy()
})

it('says that SMS access is off when it was taken away after it was checked', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.mocked(SMSService.getTransactionalSMS).mockImplementation(async () => {
    setAccess(false)
    return UNREAD
  })
  await renderScreen()

  expect(screen.getByText('SMS access is off')).toBeTruthy()
  expect(screen.queryByText('Something went wrong')).toBeNull()
})

describe('spends Rose is sure about', () => {
  const card = (amount: string, merchant: string) =>
    `INR ${amount} spent on ICICI Bank Card XX0000 on 01-Dec-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
  const result = () => screen.queryByTestId('scan-result-title')?.children.join('')
  const reads = () => jest.mocked(SMSService.getTransactionalSMS).mock.calls.length
  /** Rows of the ledger, and what Rose has learned. */
  const stored = async () => ({
    transactions: await local.db.select().from(transactions),
    merchants: await local.db.select().from(merchants),
    aliases: await local.db.select().from(merchantAliases),
    links: await local.db.select().from(merchantLinks),
  })

  beforeEach(async () => {
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const extractionPattern = card('<AMT>', '<MERCHANT>')
    const groupingPattern = normalizeSMSTemplate(card('480.00', 'SHOP'))
    await local.db
      .insert(patterns)
      .values({ name: 'card', groupingPattern, extractionPattern, type: 'debit', status: PATTERN_STATUS.Approved })
    const [{ id: merchantId }] = await local.db.insert(merchants).values({ name: 'Sunrise Dairy' }).returning()
    await local.db.insert(transactions).values(
      [31, 62, 93].map((days) => ({
        amount: 60,
        type: 'debit' as const,
        source: 'manual' as const,
        merchantId,
        categoryId: 1,
        occurredAt: new Date(Date.now() - days * 24 * 60 * 60_000),
      }))
    )
    arrive(card('90.00', 'SUNRISE DAIRY'), 3)
    arrive(card('480.50', 'SUNRISE DAIRY'), 2)
    arrive(card('700.00', 'NEW SHOP'), 1)
  })

  it('are added and shown first, read out, and then the rest is reviewed', async () => {
    fillHome()
    await renderScreen()

    expect(result()).toBe('Added 2 · 1 needs you')
    expect(screen.getByText('₹570.50 in total')).toBeTruthy()
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Added 2, ₹570.50 in total. 1 needs you'
    )
    expect(isHomeStale()).toEqual([true, true])
    expect(await spent()).toEqual(
      expect.arrayContaining([
        [90, 'Food'],
        [480.5, 'Food'],
      ])
    )

    await press('Review 1')
    expect(left()).toBe('1 left')
    expect(screen.getByText('₹700')).toBeTruthy()
    // Back leads to the result, also Android's.
    expect(screen.queryByTestId('review-added')).toBeNull()
    await press('Back')
    expect(result()).toBe('Added 2 · 1 needs you')
    await press('Back')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('go back to the review together, and leave everything as it was', async () => {
    const before = await stored()
    await renderScreen()
    const files = await giveScreenshots()
    await press('Undo all')
    await fireEvent.press(screen.getByTestId('scan-result-undo-dialog-confirm'))
    await settle()

    expect(await stored()).toEqual(before)
    // Of the three past expenses.
    expect(files()).toHaveLength(3)
    expect(left()).toBe('3 left')
    expect(await statuses()).toEqual(['unmatched', 'unmatched', 'unmatched'])
    // The next one shows what Rose filed it under.
    await review('Skip', 2)
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
  })

  it('are asked about while a receipt of theirs is still being stored', async () => {
    await renderScreen()
    const [{ id }] = await local.db.select().from(transactions).where(eq(transactions.amount, 90))
    await act(() => changeAddingReceipts(id, 1))
    const move = /^Move Sunrise Dairy, ₹90,/
    await press(move)
    expect(screen.getByText(/ The receipt kept with it is deleted too\.$/)).toBeTruthy()
    await press('Cancel')
    expect(result()).toBe('Added 2 · 1 needs you')

    // It could not be kept: there is nothing to lose, and no question.
    await act(() => changeAddingReceipts(id, -1))
    await press(move)
    await settle()
    expect(screen.queryByTestId('scan-result-move-dialog')).toBeNull()
    expect(result()).toBe('Added 1 · 2 need you')
  })

  it('go to the review one by one, and the rest is undone together', async () => {
    const before = await stored()
    await renderScreen()
    await press('Move Sunrise Dairy, ₹480.50, to review')
    await settle()
    expect(result()).toBe('Added 1 · 2 need you')

    await press('Review 2')
    expect(left()).toBe('2 left')
    await press('Back')
    await press('Undo')
    await settle()
    expect(await stored()).toEqual(before)
    expect(left()).toBe('3 left')
  })

  it('stay in reach from the review after the screen was left, and a new scan adds none of them again', async () => {
    await renderScreen()
    await press('Move Sunrise Dairy, ₹90, to review')
    await settle()
    await screen.unmount()

    await renderScreen()
    expect(result()).toBeUndefined()
    expect(left()).toBe('2 left')
    await press('Rose added 1 by itself, ₹480.50 in total. Check or undo.')
    expect(result()).toBe('Added 1 · 2 need you')
    await press('Back')
    expect(left()).toBe('2 left')
  })

  describe('with an earlier scan that added some too', () => {
    /** Scans the first messages, long ago or a moment ago, then one more message, and shows the result of that. */
    async function scanTwice(daysBetween: number) {
      await renderScreen()
      expect(result()).toBe('Added 2 · 1 needs you')
      await screen.unmount()
      const earlier = new Date(Date.now() - daysBetween * 24 * 60 * 60_000)
      await local.db.update(transactions).set({ addedByScanAt: earlier }).where(isNotNull(transactions.addedByScanAt))
      arrive(card('55.00', 'SUNRISE DAIRY'), 0)
      await renderScreen()
      expect(result()).toBe('Added 1 · 1 needs you')
    }
    const fromEarlier = async () =>
      (await stored()).transactions.filter(({ addedByScanAt }) => addedByScanAt !== null).map(({ amount }) => amount)
    const deleteLast = async () => {
      await deleteTransaction(local.db, (await stored()).transactions.at(-1)!.id)
      await act(async () => invalidateExpenseQueries(queryClient))
    }

    it.each([
      ['Undo', 40, () => press('Undo')],
      ['Undo', 0.01, () => press('Undo')],
      ['moving the last one to review', 40, () => press('Move Sunrise Dairy, ₹55, to review')],
      ['deleting the last one on its own page', 40, deleteLast],
    ])('shows the review after %s (%p days apart), and never the earlier scan', async (_, days, takeLast) => {
      await scanTwice(days)
      await takeLast()
      await settle()

      expect(result()).toBeUndefined()
      expect(screen.getByTestId('review-card')).toBeTruthy()
      expect(screen.queryByTestId('review-added')).toBeNull()
      const kept = await fromEarlier()
      expect(kept.filter((amount) => amount !== 55)).toEqual([90, 480.5])

      // Nor after the app was started again.
      await screen.unmount()
      queryClient.clear()
      await renderApp(<SmsReviewScreen />)
      await settle()
      expect(screen.queryByTestId('review-added')).toBeNull()
      expect(result()).toBeUndefined()
    })

    it('leads back to the later one after the app was started again, and Undo takes that one only', async () => {
      await scanTwice(0.01)
      await screen.unmount()
      queryClient.clear()
      await renderApp(<SmsReviewScreen />)
      await settle()

      await press('Rose added 1 by itself, ₹55 in total. Check or undo.')
      expect(result()).toBe('Added 1 · 1 needs you')
      await press('Undo')
      await settle()
      expect(result()).toBeUndefined()
      expect(await fromEarlier()).toEqual([90, 480.5])
    })
  })

  describe('and payments that are in Rose already', () => {
    const REFERENCE = '987654323450'
    const messages = () => screen.queryByText(/^1 already in Rose/)

    async function record() {
      const [{ id: merchantId }] = await local.db.insert(merchants).values({ name: 'Demo Grocer' }).returning()
      await local.db.insert(transactions).values({
        amount: 345,
        type: 'debit',
        source: 'screenshot',
        merchantId,
        categoryId: 1,
        occurredAt: new Date(),
        refNumber: REFERENCE,
      })
    }
    // Its reference ends in the first four characters of the amount.
    const MESSAGE = upi('3450', 'grocer@upi').replace('Rs.3450', 'Rs.345.00')

    it('are told of beside what was added, and Undo all takes both back', async () => {
      await record()
      arrive(MESSAGE, 4)
      const before = await stored()
      await renderScreen()
      expect(result()).toBe('Added 2 · 1 needs you')
      expect(screen.getByText('₹570.50 in total · 1 already in Rose')).toBeTruthy()
      expect((await stored()).transactions).toHaveLength(6)

      await press('Undo all')
      expect(screen.getByText('Undo all 3?')).toBeTruthy()
      await fireEvent.press(screen.getByTestId('scan-result-undo-dialog-confirm'))
      await settle()
      expect(await stored()).toEqual(before)
      expect(left()).toBe('4 left')
      expect(screen.queryByTestId('review-added')).toBeNull()
    })

    it('are the result when nothing was added, in reach from the review later, and undone at once', async () => {
      inbox = []
      await record()
      arrive(MESSAGE, 4)
      arrive(card('700.00', 'NEW SHOP'), 1)
      const before = await stored()
      await renderScreen()
      expect(result()).toBe('1 already in Rose · 1 needs you')
      await press('Review 1')
      expect(screen.getByText('₹700')).toBeTruthy()
      await press('Back')
      expect(result()).toBe('1 already in Rose · 1 needs you')
      await screen.unmount()

      await renderScreen()
      expect(left()).toBe('1 left')
      await press('1 already in Rose, Rose put the message with the expense. Check or undo.')
      await press('Undo')
      await settle()
      expect(result()).toBeUndefined()
      expect(messages()).toBeNull()
      expect(left()).toBe('2 left')
      expect(await stored()).toEqual(before)
    })

    it('are the result when nothing waits either, in place of "Nothing new"', async () => {
      inbox = []
      await record()
      arrive(MESSAGE, 4)
      await renderScreen()
      expect(result()).toBe('1 already in Rose')
      expect(screen.queryByText('Nothing new')).toBeNull()
      await press('Done')
      expect(mockRouter.back).toHaveBeenCalledTimes(1)
    })

    it('are still told of once every added one was moved to the review', async () => {
      await record()
      arrive(MESSAGE, 4)
      await renderScreen()
      await press('Move Sunrise Dairy, ₹90, to review')
      await settle()
      await press('Move Sunrise Dairy, ₹480.50, to review')
      await settle()
      expect(result()).toBe('1 already in Rose · 3 need you')
    })

    it('stay as they are when Undo fails, and it says so', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      inbox = []
      await record()
      arrive(MESSAGE, 4)
      await renderScreen()
      const before = await stored()
      jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk I/O error'))
      await press('Undo')
      await settle()
      expect(screen.getByText('Couldn’t undo')).toBeTruthy()
      expect(await stored()).toEqual(before)
      expect(result()).toBe('1 already in Rose')
    })
  })

  it('are no longer offered from the review a day later', async () => {
    await renderScreen()
    await screen.unmount()
    const scanAt = Date.now() - 25 * 60 * 60_000
    storage.set(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, scanAt)
    await local.db
      .update(transactions)
      .set({ addedByScanAt: new Date(scanAt) })
      .where(isNotNull(transactions.addedByScanAt))

    await renderScreen()
    expect(left()).toBe('1 left')
    expect(screen.queryByTestId('review-added')).toBeNull()
  })

  it('open as expenses, and show what was changed there', async () => {
    await renderScreen()
    await press(/^Sunrise Dairy, ₹480.50, Food, /)
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(shared)/expense/[id]', params: { id: 5 } })

    await local.db.update(transactions).set({ categoryId: 2 }).where(eq(transactions.id, 5))
    await act(async () => invalidateExpenseQueries(queryClient))
    await settle()
    expect(screen.getByRole('button', { name: /^Sunrise Dairy, ₹480.50, Bills, / })).toBeTruthy()
  })

  it('stay as they are when they cannot be taken back, and it says so', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await renderScreen()
    jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk I/O error'))
    await press('Move Sunrise Dairy, ₹90, to review')
    await settle()
    expect(screen.getByText('Couldn’t move it to review')).toBeTruthy()
    expect((await stored()).transactions).toHaveLength(5)

    await press('Move Sunrise Dairy, ₹90, to review')
    await settle()
    expect((await stored()).transactions).toHaveLength(4)
  })

  it('are learned from again after each Add: a spend of another category makes Rose unsure', async () => {
    await local.db.update(patterns).set({ status: PATTERN_STATUS.NeedsReview })
    await renderScreen()
    await review('Skip', 2)
    // Not added, because its format is not approved, but with the best guess.
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
    await press('Bills')
    await review('Add', 1)
    expect(screen.getByRole('button', { name: 'Bills' })).toBeSelected()
  })

  it('are none for a merchant set to Always ask, whose cards start from what Rose has learned', async () => {
    await local.db.update(merchants).set({ alwaysAsk: true })
    await renderScreen()
    expect(screen.queryByTestId('scan-result-title')).toBeNull()
    expect((await stored()).transactions).toHaveLength(3)
    // The newest is from a merchant Rose does not know.
    await review('Skip', 2)
    expect(screen.getByRole('button', { name: 'Food' })).toBeSelected()
  })

  it('are not read when the app comes back, or when the review opens from a link', async () => {
    await renderApp(<SmsReviewScreen />)
    await settle()
    expect(reads()).toBe(0)
    expect(screen.getByText('Scan your messages')).toBeTruthy()

    await press('Scan SMS')
    await settle()
    expect(reads()).toBe(1)
    expect(result()).toBe('Added 2 · 1 needs you')

    await act(async () => changeAppState('active'))
    await settle()
    expect(reads()).toBe(1)
    expect(result()).toBe('Added 2 · 1 needs you')
  })

  it('answers Android’s Back in the review with the result, and leaves the screen from there', async () => {
    const handlers: (() => unknown)[] = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
      const handler = listener as () => unknown
      handlers.push(handler)
      return { remove: () => handlers.splice(handlers.indexOf(handler), 1) }
    })
    await renderScreen()
    expect(handlers).toEqual([])
    await press('Review 1')
    await act(async () => expect(handlers.at(-1)?.()).toBe(true))
    expect(result()).toBe('Added 2 · 1 needs you')
    expect(handlers).toEqual([])
  })
})

describe('the line on the result of a late scan (#294)', () => {
  const card = (amount: string, merchant: string) =>
    `INR ${amount} spent on ICICI Bank Card XX0000 on 01-Dec-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
  const DAY = 24 * 60 * 60_000
  const LINK = 'Your scan before this one was 12 days ago. Rose can remind you sooner. Turn on reminders'
  const line = () => screen.queryByTestId('scan-result-reminders')
  const offeredFor = () => JSON.parse(storage.getString(MMKV_KEYS.REMINDERS.OFFERED_FOR) ?? '[]') as number[]

  beforeEach(async () => {
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    await local.db.insert(patterns).values({
      name: 'card',
      groupingPattern: normalizeSMSTemplate(card('480.00', 'SHOP')),
      extractionPattern: card('<AMT>', '<MERCHANT>'),
      type: 'debit',
      status: PATTERN_STATUS.Approved,
    })
    const [{ id: merchantId }] = await local.db.insert(merchants).values({ name: 'Sunrise Dairy' }).returning()
    await local.db.insert(transactions).values(
      [31, 62, 93].map((days) => ({
        amount: 60,
        type: 'debit' as const,
        source: 'manual' as const,
        merchantId,
        categoryId: 1,
        occurredAt: new Date(Date.now() - days * DAY),
      }))
    )
    arrive(card('90.00', 'SUNRISE DAIRY'), 3)
    arrive(card('700.00', 'NEW SHOP'), 1)
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now() - 12 * DAY)
  })

  it('says how late the scan was, and opens Scan reminders, which it turns nothing on for', async () => {
    await renderScreen()

    expect(screen.getByTestId('scan-result-title').children.join('')).toBe('Added 1 · 1 needs you')
    expect(line()).toBeTruthy()
    await fireEvent.press(screen.getByRole('link', { name: LINK }))
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/settings/reminders')
    expect(storage.getBoolean(MMKV_KEYS.REMINDERS.ON)).toBeUndefined()
    expect(offeredFor()).toEqual([storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT)])
  })

  it('stays with that result when the review leads back to it, and counts once', async () => {
    await renderScreen()
    await press('Review 1')
    expect(line()).toBeNull()
    await press('Back')

    expect(line()).toBeTruthy()
    expect(offeredFor()).toHaveLength(1)
  })

  it('is on the third late scan, and not on a fourth', async () => {
    storage.set(MMKV_KEYS.REMINDERS.OFFERED_FOR, JSON.stringify([1, 2]))
    await renderScreen()
    expect(line()).toBeTruthy()
    expect(offeredFor()).toHaveLength(3)
    await screen.unmount()

    arrive(card('95.00', 'SUNRISE DAIRY'), 0)
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now() - 12 * DAY)
    await renderScreen()
    expect(screen.getByTestId('scan-result-title').children.join('')).toMatch(/^Added 1/)
    expect(line()).toBeNull()
    expect(offeredFor()).toHaveLength(3)
  })

  it.each<[string, () => void]>([
    ['a scan two days after the one before', () => storage.set(MMKV_KEYS.SMS.LAST_READ_AT, Date.now() - 2 * DAY)],
    ['a first scan', () => storage.remove(MMKV_KEYS.SMS.LAST_READ_AT)],
    ['reminders on', () => storage.set(MMKV_KEYS.REMINDERS.ON, true)],
    ['reminders turned on once, and off again', () => storage.set(MMKV_KEYS.REMINDERS.EVER_ON, true)],
    ['a build without reminders', () => (mockRemindersOn = false)],
  ])('is not there after %s', async (_, arrange) => {
    arrange()
    await renderScreen()

    expect(screen.getByTestId('scan-result-title')).toBeTruthy()
    expect(line()).toBeNull()
    expect(storage.getString(MMKV_KEYS.REMINDERS.OFFERED_FOR)).toBeUndefined()
  })
})

describe('more spends of a merchant Rose has become sure about', () => {
  const card = (amount: string, merchant: string) =>
    `INR ${amount} spent on ICICI Bank Card XX0000 on 01-Dec-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
  const title = () => screen.queryByText(/ more (of .*)?from /)?.children.join('')
  const ledger = async () => ({
    transactions: await local.db.select().from(transactions),
    merchants: await local.db.select().from(merchants),
    aliases: await local.db.select().from(merchantAliases),
    links: await local.db.select().from(merchantLinks),
  })
  const listed = () =>
    screen.getAllByRole('button', { name: /^Add / }).map(({ props }) => props.accessibilityLabel as string)
  /** The list draws in new places what comes later; once more from the start, the order is the one on the screen. */
  async function listAgain() {
    await fireEvent.press(screen.getByRole('radio', { name: 'Card view' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
  }
  const answer = async (name: string) => {
    await act(() => later(TAP_PAUSE))
    await press(name)
    await settle()
  }

  beforeEach(async () => {
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const groupingPattern = normalizeSMSTemplate(card('480.00', 'SHOP'))
    await local.db.insert(patterns).values({
      name: 'card',
      groupingPattern,
      extractionPattern: card('<AMT>', '<MERCHANT>'),
      type: 'debit',
      status: PATTERN_STATUS.Approved,
    })
    await local.db.insert(merchants).values([{ name: 'Sunrise Dairy' }, { name: 'Uber' }])
    // Two each: one more, and Rose is sure.
    await local.db.insert(transactions).values(
      [31, 62].flatMap((days) =>
        [1, 2].map((merchantId) => ({
          amount: 60 + days,
          type: 'debit' as const,
          source: 'manual' as const,
          merchantId,
          categoryId: merchantId,
          occurredAt: new Date(Date.now() - days * 24 * 60 * 60_000),
        }))
      )
    )
    arrive(card('480.00', 'SUNRISE DAIRY'), 9)
    arrive(card('90.50', 'SUNRISE DAIRY'), 8)
    arrive(card('700.00', 'NEW SHOP'), 7)
    arrive(card('130.00', 'SUNRISE DAIRY'), 5)
    arrive(card('55.00', 'SUNRISE DAIRY'), 3)
    arrive(card('210.00', 'SUNRISE DAIRY'), 1)
  })

  /** Files the top card under Food: its merchant has only a suggestion so far. */
  async function addFood(then: number) {
    await press('Food')
    await review('Add', then)
  }

  it('are offered before the next spend, read out, and added together, with one Undo for them', async () => {
    await renderScreen()
    expect(title()).toBeUndefined()
    await addFood(5)

    expect(title()).toBe('4 more from Sunrise Dairy')
    expect(screen.getByText('₹755.50 in total · Food')).toBeTruthy()
    expect(screen.getByText('and 1 more')).toBeTruthy()
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      '4 more from Sunrise Dairy. ₹755.50 in total · Food'
    )
    // Neither a card to swipe nor chips.
    expect(screen.queryByTestId('review-card')).toBeNull()
    expect(screen.queryByText('Bills')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()

    const before = await ledger()
    jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear()
    await answer('Add 4 from Sunrise Dairy')
    expect(screen.getByText('Added 4 from Sunrise Dairy')).toBeTruthy()
    expect(jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.flat()).toEqual([
      'Added 4 from Sunrise Dairy. NEW SHOP, ₹700. 1 left',
    ])
    expect(left()).toBe('1 left')
    expect(screen.getByText('₹700')).toBeTruthy()
    expect(title()).toBeUndefined()
    expect((await ledger()).transactions).toHaveLength(before.transactions.length + 4)
    // The user added them: they are not among what Rose added by itself.
    expect(screen.queryByTestId('review-added')).toBeNull()

    await press('Undo')
    await settle()
    expect(await ledger()).toEqual(before)
    expect(left()).toBe('5 left')
    expect(screen.getByText('₹55')).toBeTruthy()
    expect(title()).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    // Nor after the next Add in this visit.
    await act(() => later(TAP_PAUSE))
    await review('Add', 4)
    expect(title()).toBeUndefined()
  })

  it('stay where they are after One by one, and are not offered again', async () => {
    await renderScreen()
    await addFood(5)
    await answer('One by one, Sunrise Dairy')
    expect(title()).toBeUndefined()
    expect(left()).toBe('5 left')
    expect(screen.getByText('₹55')).toBeTruthy()
    await act(() => later(TAP_PAUSE))
    await review('Add', 4)
    expect(title()).toBeUndefined()
    expect(screen.getByText('₹130')).toBeTruthy()
  })

  it('ignores a second tap meant for the buttons that were there before', async () => {
    await renderScreen()
    await addFood(5)
    // The third of three quick taps on Add.
    await press('Add 4 from Sunrise Dairy')
    await settle()
    expect(title()).toBe('4 more from Sunrise Dairy')

    await answer('One by one, Sunrise Dairy')
    await press('Skip')
    await act(() => later(250))
    expect(left()).toBe('5 left')
    expect(await statuses()).not.toContain('skipped')
  })

  it('are offered once when Add 4 is tapped twice', async () => {
    await renderScreen()
    await addFood(5)
    await act(() => later(TAP_PAUSE))
    const add = screen.getByRole('button', { name: 'Add 4 from Sunrise Dairy' })
    await fireEvent.press(add)
    await fireEvent.press(add)
    await settle()
    expect((await ledger()).transactions).toHaveLength(4 + 1 + 4)
    expect(left()).toBe('1 left')
  })

  it('are offered in the list where the spend was, and go down as they are reviewed there', async () => {
    // Its cards start from Food.
    await local.db.insert(merchantLinks).values({ merchantId: 1, categoryId: 1 })
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await press('Add Sunrise Dairy, ₹130')
    await settle()
    await listAgain()
    expect(listed()).toEqual([
      'Add Sunrise Dairy, ₹210',
      'Add Sunrise Dairy, ₹55',
      'Add 4 from Sunrise Dairy',
      'Add NEW SHOP, ₹700',
      'Add Sunrise Dairy, ₹90.50',
      'Add Sunrise Dairy, ₹480',
    ])

    await answer('Skip Sunrise Dairy, ₹55')
    expect(title()).toBe('3 more from Sunrise Dairy')
    await listAgain()
    expect(listed().indexOf('Add 3 from Sunrise Dairy')).toBe(1)

    // Skip is taken back, and the offer has it again. Another merchant does not matter to it.
    await press('Undo')
    await settle()
    expect(title()).toBe('4 more from Sunrise Dairy')
    await answer('Skip NEW SHOP, ₹700')

    await answer('Add 4 from Sunrise Dairy')
    expect(screen.getByText('Added 4 from Sunrise Dairy')).toBeTruthy()
    expect(left()).toBe('0 left')
    // Beside the count and in the message: the same Undo.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Undo' })[0])
    await settle()
    await listAgain()
    expect(listed()).toEqual([
      'Add Sunrise Dairy, ₹210',
      'Add Sunrise Dairy, ₹55',
      'Add Sunrise Dairy, ₹90.50',
      'Add Sunrise Dairy, ₹480',
    ])
  })

  it('leave out one the user has picked another category for', async () => {
    await local.db.insert(merchantLinks).values({ merchantId: 1, categoryId: 1 })
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await press('Add Sunrise Dairy, ₹210')
    await settle()
    expect(title()).toBe('4 more from Sunrise Dairy')

    // The newest of the four.
    const pick = async (category: string) => {
      const [first] = screen.getAllByRole('button', { name: /^Category for Sunrise Dairy, / })
      await fireEvent.press(first)
      await fireEvent.press(screen.getByRole('radio', { name: category, includeHiddenElements: true }))
      await fireEvent.press(screen.getByRole('button', { name: `Move to ${category}`, includeHiddenElements: true }))
      await settle()
    }
    await pick('Bills')
    expect(title()).toBe('3 more from Sunrise Dairy')
    expect(screen.getByText('₹700.50 in total · Food')).toBeTruthy()
    await answer('Add 3 from Sunrise Dairy')
    expect(screen.getByText('Added 3 from Sunrise Dairy')).toBeTruthy()
    expect((await spent()).filter(([amount]) => amount === 55)).toEqual([])
    expect(screen.getByRole('button', { name: 'Category for Sunrise Dairy, Bills' })).toBeTruthy()

    await press('Undo')
    await settle()
    expect((await ledger()).transactions).toHaveLength(4 + 1)
  })

  describe('of a format nobody taught (#282)', () => {
    beforeEach(async () => {
      await local.db.update(patterns).set({ status: PATTERN_STATUS.NeedsReview, decidedBy: null })
    })
    const formatOf = async () =>
      (await local.db.select().from(patterns)).map(({ status, decidedBy }) => [status, decidedBy])

    it('are offered after the third Add that Rose read right, and Undo of it takes the offer and the approval back', async () => {
      await renderScreen()
      await addFood(5)
      await addFood(4)
      expect(title()).toBeUndefined()
      expect(await formatOf()).toEqual([[PATTERN_STATUS.NeedsReview, null]])

      await addFood(3)
      expect(title()).toBe('2 more from Sunrise Dairy')
      expect(await formatOf()).toEqual([[PATTERN_STATUS.Approved, 'rose']])

      await press('Undo')
      await settle()
      expect(title()).toBeUndefined()
      expect(await formatOf()).toEqual([[PATTERN_STATUS.NeedsReview, null]])
    })
  })

  describe('in the list', () => {
    beforeEach(async () => {
      await local.db.insert(merchantLinks).values({ merchantId: 1, categoryId: 1 })
      // In another layout, so it waits whatever becomes of the format.
      arrive(upi('333.00', 'demochai@upi'), 20)
      await renderScreen()
      await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
      await press('Add Sunrise Dairy, ₹210')
      await settle()
      expect(title()).toBe('4 more from Sunrise Dairy')
    })

    it('are not added by the second tap of a double tap on Add, nor is the next spend after One by one', async () => {
      const before = await ledger()
      await press('Add 4 from Sunrise Dairy')
      await settle()
      expect(await ledger()).toEqual(before)
      expect(title()).toBe('4 more from Sunrise Dairy')

      await answer('One by one, Sunrise Dairy')
      await press('Add Sunrise Dairy, ₹55')
      await press('Skip Sunrise Dairy, ₹55')
      await settle()
      expect(await ledger()).toEqual(before)
      expect(listed()).toHaveLength(6)
    })

    it('are counted from what waits: with their format ignored meanwhile there is no offer', async () => {
      // As Message formats does, opened over the review by its link: no way leads there while spends wait.
      const change = async (status: 'rejected' | 'approved') => {
        await setMessageFormatStatus(1, status)
        await act(async () => invalidateFormatQueries(queryClient))
        await settle()
      }
      await change('rejected')
      expect(title()).toBeUndefined()
      await change('approved')
      expect(title()).toBe('4 more from Sunrise Dairy')

      // One of them is gone: the others are what it says, and what it adds.
      await local.db.update(smsMessages).set({ matchStatus: 'skipped' }).where(eq(smsMessages.id, 2))
      await act(async () => queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] }))
      await settle()
      expect(title()).toBe('3 more from Sunrise Dairy')
      await answer('Add 3 from Sunrise Dairy')
      expect(screen.getByText('Added 3 from Sunrise Dairy')).toBeTruthy()
    })
  })

  it('come again after the Add before them is taken back and done again', async () => {
    await renderScreen()
    await addFood(5)
    await press('Undo')
    await settle()
    expect(title()).toBeUndefined()
    expect(screen.getByText('₹210')).toBeTruthy()

    await act(() => later(TAP_PAUSE))
    await review('Add', 5)
    expect(title()).toBe('4 more from Sunrise Dairy')
  })

  it('stay on offer when they cannot be added, and it says so', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await renderScreen()
    await addFood(5)
    const before = await ledger()
    jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk I/O error'))
    await answer('Add 4 from Sunrise Dairy')
    expect(screen.getByText('Couldn’t add the expenses')).toBeTruthy()
    expect(title()).toBe('4 more from Sunrise Dairy')
    expect(await ledger()).toEqual(before)
    expect(left()).toBe('5 left')

    await answer('Add 4 from Sunrise Dairy')
    expect(left()).toBe('1 left')
  })

  it('are shown again, and none added, when other spends wait by then', async () => {
    await renderScreen()
    await addFood(5)
    const before = await ledger()
    await local.db.update(smsMessages).set({ matchStatus: 'ignored' }).where(eq(smsMessages.id, 2))
    await answer('Add 4 from Sunrise Dairy')
    expect(screen.getByText('These spends changed, so none were added')).toBeTruthy()
    expect(await ledger()).toEqual(before)
    expect(title()).toBe('3 more from Sunrise Dairy')
    await answer('Add 3 from Sunrise Dairy')
    expect(left()).toBe('1 left')
  })
})

describe('the link to the skipped spends', () => {
  const link = () => screen.queryByTestId('review-skipped')?.props.accessibilityLabel
  // What the list of them does, on a screen of its own over this one.
  const bringBack = async (smsId: number) => {
    await returnSmsToReview(local.db, [smsId])
    await act(async () => {
      await Promise.all(
        [SKIPPED_SPENDS_QUERY_KEY, SMS_TRANSACTIONS_QUERY_KEY].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      )
    })
    await settle()
  }

  beforeEach(() => {
    arrive(upi('250.00', 'swiggy@icici'), 3)
    arrive(upi('480.00', 'bluetokai@hdfc'), 2)
    arrive(upi('99.00', 'demochai@upi'), 1)
  })

  it('counts what was skipped, in the cards and in the list, and Undo takes it off again', async () => {
    await renderScreen()
    expect(link()).toBeUndefined()
    await review('Skip', 2)
    expect(link()).toBe('Skipped spends, 1')
    await press('Undo')
    await settle()
    expect(link()).toBeUndefined()

    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    await press(/^Skip .*480/)
    await settle()
    expect(screen.getByText('Skipped · 1')).toBeTruthy()
    await press('Skipped spends, 1')
    expect(mockRouter.push).toHaveBeenCalledWith('/(shared)/skipped-spends')
    // The list of them, as the next screen shows it at once, is what the database has.
    const shown = queryClient.getQueryData<QueuedSpend[]>([SKIPPED_SPENDS_QUERY_KEY])
    expect(shown).toMatchObject((await fetchSkippedSpends()).map(({ smsId }) => ({ smsId })))
  })

  it('does not read all skipped messages again after each Skip', async () => {
    await renderScreen()
    const read = jest.spyOn(smsRepository, 'getSkippedSms')
    await review('Skip', 2)
    await review('Skip', 1)
    await press('Undo')
    await settle()
    expect(link()).toBe('Skipped spends, 1')
    expect(read).not.toHaveBeenCalled()
  })

  it('stays when nothing is left, and after the review opens again without a scan', async () => {
    await renderScreen()
    await review('Skip', 2)
    await review('Skip', 1)
    await review('Skip', 0)
    expect(screen.getByText('Queue clear')).toBeTruthy()
    expect(link()).toBe('Skipped spends, 3')

    await screen.unmount()
    queryClient.clear()
    await renderApp(<SmsReviewScreen />)
    await settle()
    expect(screen.getByText('Scan your messages')).toBeTruthy()
    expect(link()).toBe('Skipped spends, 3')
  })

  it('has a spend that was brought back wait by its date, with nothing left to undo', async () => {
    await renderScreen()
    await review('Skip', 2)
    await review('Skip', 1)
    // The 480 was skipped last.
    await bringBack(2)
    expect(left()).toBe('2 left')
    expect(link()).toBe('Skipped spends, 1')
    expect(screen.getByText('₹480')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
  })
})

describe('a tap in the list right after a spend has gone', () => {
  const buttons = () =>
    screen.getAllByRole('button', { name: /^(Add|Skip) .*₹/ }).map(({ props }) => props.accessibilityLabel as string)
  const waiting = () => buttons().filter((name) => name.startsWith('Add')).length

  beforeEach(async () => {
    arrive(upi('250.00', 'swiggy@icici'), 3)
    arrive(upi('480.00', 'bluetokai@hdfc'), 2)
    arrive(upi('99.00', 'demochai@upi'), 1)
  })

  async function openList() {
    await renderScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
    expect(waiting()).toBe(3)
  }

  it.each([
    ['Add', /^Add .*₹99/, 1],
    ['Skip', /^Skip .*₹99/, 0],
  ])(
    'does not add or skip the one that moved up after %s, and the next one a moment later does',
    async (_, first, added) => {
      await openList()
      await press(first)
      await settle()
      expect(waiting()).toBe(2)

      await press(/^Add .*₹480/)
      await press(/^Skip .*₹480/)
      await settle()
      expect(waiting()).toBe(2)
      expect(await local.db.select().from(transactions)).toHaveLength(added)

      await act(() => later(TAP_PAUSE))
      await press(/^Add .*₹480/)
      await settle()
      expect(waiting()).toBe(1)
      expect(await local.db.select().from(transactions)).toHaveLength(added + 1)
    }
  )

  describe('on the question about the next spend’s merchant, which comes up under the finger', () => {
    const no = () => screen.queryByRole('button', { name: 'No, not Sunrise Dairy' })
    const yes = () => screen.queryByRole('button', { name: 'Yes, same as Sunrise Dairy' })
    const rejections = () => local.db.select().from(merchantAliasRejections)

    beforeEach(async () => {
      await fileUnder('Sunrise Dairy', 'Food')
      arrive('INR 75.00 spent on ICICI Bank Card XX0000 on 01-Dec-26 at SUNRISE DAIRY PV. Avl Lmt: INR 50,000.00.', 0.5)
      arrive(upi('60.00', 'demostall@upi'), 0.2)
    })

    it.each([
      ['Skip', /^Skip .*₹60/],
      ['Add', /^Add .*₹60/],
    ])('answers nothing right after %s, and a moment later it does', async (_, first) => {
      await renderScreen()
      await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
      await press(first)
      await settle()
      await fireEvent.press(no()!)
      await settle()
      await fireEvent.press(yes()!)
      await settle()
      expect(await rejections()).toEqual([])
      expect(no()).toBeTruthy()

      await act(() => later(TAP_PAUSE))
      await fireEvent.press(yes()!)
      expect(yes()).toBeNull()
      // "Change" is now where Yes was: a second tap takes nothing back.
      const change = () => press('Change, same as Sunrise Dairy')
      await change()
      expect(yes()).toBeNull()
      await act(() => later(TAP_PAUSE))
      await change()
      expect(yes()).toBeTruthy()

      await act(() => later(TAP_PAUSE))
      await fireEvent.press(no()!)
      await settle()
      expect(await rejections()).toHaveLength(1)
      expect(no()).toBeNull()
      // Skip and Add have moved up to where No and Yes were.
      const left = waiting()
      await press(/^Skip .*₹75/)
      await press(/^Add .*₹75/)
      await settle()
      expect(waiting()).toBe(left)
      await act(() => later(TAP_PAUSE))
      await press(/^Skip .*₹75/)
      await settle()
      expect(waiting()).toBe(left - 1)
    })

    it('answers at once with TalkBack on', async () => {
      jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
      await renderScreen()
      await fireEvent.press(screen.getByRole('radio', { name: 'List view' }))
      await press(/^Skip .*₹60/)
      await settle()
      await fireEvent.press(no()!)
      await settle()
      expect(await rejections()).toHaveLength(1)
    })
  })

  it('counts at once with TalkBack on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await openList()
    await press(/^Add .*₹99/)
    await settle()
    await press(/^Add .*₹480/)
    await settle()
    expect(waiting()).toBe(1)
    expect(await local.db.select().from(transactions)).toHaveLength(2)
  })
})

it('says that a scan found nothing new', async () => {
  await renderScreen()
  expect(screen.getByText('Nothing new')).toBeTruthy()
  expect(screen.queryByTestId('review-count')).toBeNull()
})

it('offers to scan once SMS access was allowed in Android’s settings, and reads nothing before', async () => {
  arrive(upi('250.00', 'swiggy@icici'), 1)
  setAccess(false)
  jest.mocked(allowSmsAccess).mockResolvedValue(false)
  await renderScreen()
  await press('Allow SMS access')
  await settle()
  expect(screen.getByText('SMS access is off')).toBeTruthy()

  setAccess(true)
  await act(async () => changeAppState('active'))
  await settle()
  expect(SMSService.getTransactionalSMS).not.toHaveBeenCalled()
  await press('Scan SMS')
  await settle()
  expect(left()).toBe('1 left')
})
